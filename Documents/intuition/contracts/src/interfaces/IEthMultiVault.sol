// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

/**
 * @title IEthMultiVault
 * @notice Minimal read interface for the Intuition EthMultiVault contract.
 *         Only the functions needed by GraphDomainCaveatEnforcer are declared.
 */
interface IEthMultiVault {
    /// @notice Returns the atom vault ID for a given atom data hash (0 if not found)
    function atomsByHash(bytes32 atomHash) external view returns (uint256 atomId);

    /// @notice Returns the triple vault ID for a given triple hash (0 if not found)
    function triplesByHash(bytes32 tripleHash) external view returns (uint256 tripleId);

    /// @notice Computes the canonical hash for a triple given its three component atom IDs
    function tripleHashFromAtoms(uint256 subjectId, uint256 predicateId, uint256 objectId)
        external
        pure
        returns (bytes32 hash);

    /// @notice Returns the three atom IDs (subject, predicate, object) for a given triple vault ID
    function getTripleAtoms(uint256 tripleId) external view returns (uint256, uint256, uint256);
}
