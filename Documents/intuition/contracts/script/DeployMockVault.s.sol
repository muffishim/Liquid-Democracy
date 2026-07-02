// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import { Script, console } from "forge-std/Script.sol";
import { MockEthMultiVault } from "../src/MockEthMultiVault.sol";

/**
 * @notice Deploys a MockEthMultiVault and seeds the domain-hierarchy graph:
 *
 *   branding (2) → is-a-sub-domain-of (100) → design (1)
 *   ux       (3) → is-a-sub-domain-of (100) → design (1)
 *   logo     (4) → is-a-sub-domain-of (100) → branding (2)
 *
 * Atom IDs are assigned by convention (not stored in the vault itself).
 */
contract DeployMockVault is Script {
    uint256 constant DESIGN    = 1;
    uint256 constant BRANDING  = 2;
    uint256 constant UX        = 3;
    uint256 constant LOGO      = 4;
    uint256 constant PREDICATE = 100;

    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerKey);

        MockEthMultiVault vault = new MockEthMultiVault();

        vault.addTriple(BRANDING, PREDICATE, DESIGN);   // branding ⊂ design
        vault.addTriple(UX,       PREDICATE, DESIGN);   // ux       ⊂ design
        vault.addTriple(LOGO,     PREDICATE, BRANDING); // logo     ⊂ branding

        vm.stopBroadcast();

        console.log("MockEthMultiVault:", address(vault));
        console.log("");
        console.log("=== Copy these into frontend/.env ===");
        console.log("VITE_MULTIVAULT_ADDRESS=", address(vault));
        console.log("VITE_ATOM_DESIGN=",    DESIGN);
        console.log("VITE_ATOM_BRANDING=",  BRANDING);
        console.log("VITE_ATOM_UX=",        UX);
        console.log("VITE_ATOM_LOGO=",      LOGO);
        console.log("VITE_ATOM_PREDICATE=", PREDICATE);
    }
}
