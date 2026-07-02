// SPDX-License-Identifier: MIT
pragma solidity ^0.8.23;

import { Script, console } from "forge-std/Script.sol";

interface IVaultWrite {
    function createAtom(bytes calldata atomUri) external payable returns (uint256 id);
    function createTriple(uint256 subjectId, uint256 predicateId, uint256 objectId)
        external payable returns (uint256 id);
    function getAtomCost() external view returns (uint256);
    function getTripleCost() external view returns (uint256);
}

contract SeedAtoms is Script {
    address constant VAULT = 0x2Ece8D4dEdcB9918A398528f3fa4688b1d2CAB91;

    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        IVaultWrite vault = IVaultWrite(VAULT);

        uint256 atomCost  = _atomCost(vault);
        uint256 triCost   = _triCost(vault);
        // Send 5× cost — surplus goes into the atom's initial vault deposit
        uint256 atomSend  = atomCost * 5;
        uint256 triSend   = triCost  * 5;
        console.log("atom cost (wei):",   atomCost);
        console.log("triple cost (wei):", triCost);
        console.log("sending per atom (wei):",   atomSend);
        console.log("sending per triple (wei):", triSend);

        vm.startBroadcast(deployerKey);

        uint256 designId    = vault.createAtom{value: atomSend}(bytes("design"));
        uint256 brandingId  = vault.createAtom{value: atomSend}(bytes("branding"));
        uint256 uxId        = vault.createAtom{value: atomSend}(bytes("ux"));
        uint256 logoId      = vault.createAtom{value: atomSend}(bytes("logo"));
        uint256 predicateId = vault.createAtom{value: atomSend}(bytes("is a sub-domain of"));

        // branding -> is a sub-domain of -> design
        vault.createTriple{value: triSend}(brandingId, predicateId, designId);
        // ux -> is a sub-domain of -> design
        vault.createTriple{value: triSend}(uxId, predicateId, designId);
        // logo -> is a sub-domain of -> branding
        vault.createTriple{value: triSend}(logoId, predicateId, brandingId);

        vm.stopBroadcast();

        console.log("=== Copy these into frontend/.env ===");
        console.log("VITE_ATOM_DESIGN=",    designId);
        console.log("VITE_ATOM_BRANDING=",  brandingId);
        console.log("VITE_ATOM_UX=",        uxId);
        console.log("VITE_ATOM_LOGO=",      logoId);
        console.log("VITE_ATOM_PREDICATE=", predicateId);
    }

    function _atomCost(IVaultWrite vault) internal view returns (uint256) {
        try vault.getAtomCost() returns (uint256 c) { return c; }
        catch { return 0.0001 ether; }
    }

    function _triCost(IVaultWrite vault) internal view returns (uint256) {
        try vault.getTripleCost() returns (uint256 c) { return c; }
        catch { return 0.0001 ether; }
    }
}
