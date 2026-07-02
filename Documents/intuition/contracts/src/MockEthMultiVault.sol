// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

/**
 * @title MockEthMultiVault
 * @notice Lightweight stand-in for the Intuition EthMultiVault used in POC demos.
 *         Implements only the read/write surface that GraphDomainCaveatEnforcer needs.
 */
contract MockEthMultiVault {
    mapping(bytes32 => uint256) private _triples;
    uint256 private _nextTripleId = 1;

    // -------------------------------------------------------------------------
    // Seeding (owner could gate this but it's a testnet demo)
    // -------------------------------------------------------------------------

    event TripleAdded(uint256 subjectId, uint256 predicateId, uint256 objectId, uint256 tripleId);

    function addTriple(uint256 subjectId, uint256 predicateId, uint256 objectId)
        external
        returns (uint256 tripleId)
    {
        bytes32 h = tripleHashFromAtoms(subjectId, predicateId, objectId);
        tripleId = _nextTripleId++;
        _triples[h] = tripleId;
        emit TripleAdded(subjectId, predicateId, objectId, tripleId);
    }

    // -------------------------------------------------------------------------
    // IEthMultiVault read interface (matches GraphDomainCaveatEnforcer calls)
    // -------------------------------------------------------------------------

    function triplesByHash(bytes32 hash) external view returns (uint256) {
        return _triples[hash];
    }

    function tripleHashFromAtoms(uint256 subjectId, uint256 predicateId, uint256 objectId)
        public
        pure
        returns (bytes32)
    {
        return keccak256(abi.encodePacked(subjectId, predicateId, objectId));
    }

    function atomsByHash(bytes32) external pure returns (uint256) {
        return 0;
    }

    function getTripleAtoms(uint256) external pure returns (uint256, uint256, uint256) {
        return (0, 0, 0);
    }
}
