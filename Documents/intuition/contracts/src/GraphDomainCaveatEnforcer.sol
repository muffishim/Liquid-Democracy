// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import { ICaveatEnforcer, ModeCode } from "./interfaces/ICaveatEnforcer.sol";
import { IEthMultiVault } from "./interfaces/IEthMultiVault.sol";

/**
 * @title GraphDomainCaveatEnforcer
 * @notice ERC-7710 caveat enforcer that scopes delegation authority to a domain
 *         and its sub-domains as defined by the Intuition knowledge graph.
 *
 * @dev HOW IT WORKS
 *      The delegator encodes a root domain atom ID and constraints in `terms`.
 *      At redemption time the redeemer provides the proposal's domain atom ID
 *      and a traversal path (from proposal domain up to the root domain) in `args`.
 *      The enforcer verifies each hop in the path by checking the Intuition
 *      knowledge graph for a (child, IS_SUB_DOMAIN_OF, parent) triple.
 *
 *      TERMS encoding (set once by delegator):
 *        abi.encode(
 *          uint256 rootDomainAtomId,      — root scope atom (e.g. "design")
 *          uint8   maxDepth,              — max allowed hops (≤ 10)
 *          uint256 subDomainPredicateId,  — "is a sub-domain of" predicate atom
 *          address intuitionVault,        — EthMultiVault contract address
 *          uint64  expiry                 — unix timestamp, 0 = no expiry
 *        )
 *
 *      ARGS encoding (provided by redeemer per redemption):
 *        abi.encode(
 *          uint256[] path   — path[0] = proposal domain, path[n] = root domain
 *                             length 1 means exact match with root
 *        )
 *
 *      EXECUTION CALLDATA assumption:
 *        The delegated call targets MockProposalManager.submit(uint256 domainAtomId, ...)
 *        The enforcer reads domainAtomId as the first ABI-encoded uint256 after the
 *        4-byte function selector.
 */
contract GraphDomainCaveatEnforcer is ICaveatEnforcer {
    uint8 public constant MAX_ABSOLUTE_DEPTH = 10;

    error ExpiryPassed(uint64 expiry, uint256 blockTimestamp);
    error PathTooLong(uint256 pathLength, uint256 maxDepth);
    error PathEmpty();
    error PathRootMismatch(uint256 pathEnd, uint256 rootDomainAtomId);
    error ProposalDomainMismatch(uint256 calldataDomain, uint256 pathStart);
    error InvalidHop(uint256 child, uint256 parent, uint256 predicateId);
    error InvalidTermsLength();
    error InvalidArgsLength();
    error CalldataTooShort();

    // -------------------------------------------------------------------------
    // ICaveatEnforcer — only beforeHook is implemented; others are no-ops
    // -------------------------------------------------------------------------

    function beforeHook(
        bytes calldata _terms,
        bytes calldata _args,
        ModeCode, /* _mode */
        bytes calldata _executionCalldata,
        bytes32, /* _delegationHash */
        address, /* _delegator */
        address /* _redeemer */
    ) external view override {
        _enforce(_terms, _args, _executionCalldata);
    }

    function beforeAllHook(
        bytes calldata,
        bytes calldata,
        ModeCode,
        bytes calldata,
        bytes32,
        address,
        address
    ) external pure override {}

    function afterHook(
        bytes calldata,
        bytes calldata,
        ModeCode,
        bytes calldata,
        bytes32,
        address,
        address
    ) external pure override {}

    function afterAllHook(
        bytes calldata,
        bytes calldata,
        ModeCode,
        bytes calldata,
        bytes32,
        address,
        address
    ) external pure override {}

    // -------------------------------------------------------------------------
    // Internal
    // -------------------------------------------------------------------------

    function _enforce(
        bytes calldata _terms,
        bytes calldata _args,
        bytes calldata _executionCalldata
    ) internal view {
        // Decode terms
        if (_terms.length < 160) revert InvalidTermsLength();
        (
            uint256 rootDomainAtomId,
            uint8 maxDepth,
            uint256 subDomainPredicateId,
            address intuitionVault,
            uint64 expiry
        ) = abi.decode(_terms, (uint256, uint8, uint256, address, uint64));

        // Check expiry
        if (expiry != 0 && block.timestamp > expiry) {
            revert ExpiryPassed(expiry, block.timestamp);
        }

        // Decode args (the traversal path)
        if (_args.length < 32) revert InvalidArgsLength();
        uint256[] memory path = abi.decode(_args, (uint256[]));

        if (path.length == 0) revert PathEmpty();

        // Check depth: path length - 1 = number of hops
        uint256 hops = path.length - 1;
        uint256 effectiveMax = maxDepth > MAX_ABSOLUTE_DEPTH ? MAX_ABSOLUTE_DEPTH : maxDepth;
        if (hops > effectiveMax) revert PathTooLong(path.length, effectiveMax);

        // Path must end at the root domain
        if (path[path.length - 1] != rootDomainAtomId) {
            revert PathRootMismatch(path[path.length - 1], rootDomainAtomId);
        }

        // Extract proposal domain from execution calldata.
        // Expected layout: [4-byte selector][32-byte uint256 domainAtomId][...]
        if (_executionCalldata.length < 36) revert CalldataTooShort();
        uint256 proposalDomainId = abi.decode(_executionCalldata[4:36], (uint256));

        // Path must start at the proposal domain
        if (path[0] != proposalDomainId) {
            revert ProposalDomainMismatch(proposalDomainId, path[0]);
        }

        // Exact match: proposal domain IS the root domain (path length == 1)
        if (path.length == 1) return;

        // Verify each hop exists in the Intuition knowledge graph:
        // triple (path[i], subDomainPredicateId, path[i+1]) must exist
        IEthMultiVault vault = IEthMultiVault(intuitionVault);
        for (uint256 i = 0; i < path.length - 1; i++) {
            bytes32 hash = vault.tripleHashFromAtoms(path[i], subDomainPredicateId, path[i + 1]);
            if (vault.triplesByHash(hash) == 0) {
                revert InvalidHop(path[i], path[i + 1], subDomainPredicateId);
            }
        }
    }

    // -------------------------------------------------------------------------
    // View helpers for off-chain tooling / frontend
    // -------------------------------------------------------------------------

    /// @notice Checks authority without reverting. Returns (valid, reason).
    function checkAuthority(
        bytes calldata _terms,
        bytes calldata _args,
        bytes calldata _executionCalldata
    ) external view returns (bool valid, string memory reason) {
        try this.beforeHook(_terms, _args, ModeCode.wrap(0), _executionCalldata, bytes32(0), address(0), address(0)) {
            return (true, "");
        } catch Error(string memory err) {
            return (false, err);
        } catch (bytes memory) {
            return (false, "enforcement reverted");
        }
    }

    /// @notice Encodes terms for use by off-chain tooling
    function encodeTerms(
        uint256 rootDomainAtomId,
        uint8 maxDepth,
        uint256 subDomainPredicateId,
        address intuitionVault,
        uint64 expiry
    ) external pure returns (bytes memory) {
        return abi.encode(rootDomainAtomId, maxDepth, subDomainPredicateId, intuitionVault, expiry);
    }

    /// @notice Encodes args (traversal path) for use by off-chain tooling
    function encodeArgs(uint256[] calldata path) external pure returns (bytes memory) {
        return abi.encode(path);
    }
}
