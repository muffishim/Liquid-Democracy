// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

/**
 * @title MockProposalManager
 * @notice Minimal mock governance contract used in the ERC-7710 liquid democracy POC.
 *
 * @dev In the real delegation flow the DelegationManager calls this contract on
 *      behalf of the delegate after verifying caveat enforcers (including
 *      GraphDomainCaveatEnforcer).  For the POC we expose a simple submit()
 *      function whose first argument is the domain atom ID — this is the value
 *      the enforcer reads from executionCalldata to verify scope.
 *
 *      The delegation redemption path (simplified):
 *        DelegationManager.redeemDelegations(...)
 *          → beforeHook on each caveat (incl. GraphDomainCaveatEnforcer)
 *          → calls MockProposalManager.submit(domainAtomId, ...)
 *          → afterHook on each caveat
 */
contract MockProposalManager {
    struct Proposal {
        uint256 id;
        uint256 domainAtomId;
        address submitter;
        string text;
        uint256 timestamp;
    }

    uint256 public proposalCount;
    mapping(uint256 => Proposal) public proposals;

    event ProposalSubmitted(
        uint256 indexed proposalId,
        uint256 indexed domainAtomId,
        address indexed submitter,
        string text
    );

    /**
     * @notice Submit a proposal scoped to a domain.
     * @param domainAtomId  Intuition atom ID of the proposal's domain.
     *                      MUST be the first argument — GraphDomainCaveatEnforcer
     *                      reads it from calldata at offset [4:36].
     * @param text          Human-readable proposal description.
     * @return proposalId   Sequential ID assigned to this proposal.
     */
    function submit(uint256 domainAtomId, string calldata text) external returns (uint256 proposalId) {
        proposalId = ++proposalCount;
        proposals[proposalId] = Proposal({
            id: proposalId,
            domainAtomId: domainAtomId,
            submitter: msg.sender,
            text: text,
            timestamp: block.timestamp
        });
        emit ProposalSubmitted(proposalId, domainAtomId, msg.sender, text);
    }

    /// @notice Returns a proposal by ID
    function getProposal(uint256 proposalId) external view returns (Proposal memory) {
        return proposals[proposalId];
    }
}
