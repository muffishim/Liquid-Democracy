// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import { Script, console } from "forge-std/Script.sol";
import { GraphDomainCaveatEnforcer } from "../src/GraphDomainCaveatEnforcer.sol";
import { MockProposalManager } from "../src/MockProposalManager.sol";

/**
 * @title Deploy
 * @notice Deploys GraphDomainCaveatEnforcer and MockProposalManager to Intuition testnet.
 *
 * Usage:
 *   forge script script/Deploy.s.sol \
 *     --rpc-url $INTUITION_TESTNET_RPC \
 *     --private-key $PRIVATE_KEY \
 *     --broadcast
 *
 * After deployment, set the following environment variables for the frontend:
 *   VITE_ENFORCER_ADDRESS=<GraphDomainCaveatEnforcer address>
 *   VITE_PROPOSAL_ADDRESS=<MockProposalManager address>
 */
contract Deploy is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        console.log("Deploying from:", deployer);
        console.log("Chain ID:", block.chainid);

        vm.startBroadcast(deployerKey);

        GraphDomainCaveatEnforcer enforcer = new GraphDomainCaveatEnforcer();
        MockProposalManager proposalManager = new MockProposalManager();

        vm.stopBroadcast();

        console.log("GraphDomainCaveatEnforcer:", address(enforcer));
        console.log("MockProposalManager:      ", address(proposalManager));

        // Encode example terms for the demo delegation
        // NOTE: Fill in real atom IDs after seeding the Intuition knowledge graph
        uint256 DESIGN_ATOM_ID      = 0; // TODO: replace after seeding
        uint256 PREDICATE_ATOM_ID   = 0; // TODO: replace after seeding
        address INTUITION_VAULT     = 0x2Ece8D4dEdcB9918A398528f3fa4688b1d2CAB91; // MultiVault on Intuition testnet (13579)
        uint8 MAX_DEPTH             = 3;
        uint64 EXPIRY               = 0; // no expiry for demo

        bytes memory exampleTerms = enforcer.encodeTerms(
            DESIGN_ATOM_ID, MAX_DEPTH, PREDICATE_ATOM_ID, INTUITION_VAULT, EXPIRY
        );
        console.log("Example terms (hex):");
        console.logBytes(exampleTerms);
    }
}
