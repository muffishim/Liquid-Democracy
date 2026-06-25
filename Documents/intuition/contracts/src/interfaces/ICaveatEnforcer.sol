// SPDX-License-Identifier: MIT AND Apache-2.0
pragma solidity ^0.8.23;

// Equivalent to ERC-7579 ModeCode — opaque bytes32 describing execution mode
type ModeCode is bytes32;

/**
 * @title ICaveatEnforcer
 * @notice Interface for ERC-7710 caveat enforcers.
 * @dev Exposes pre/post hooks executed during delegation redemption.
 *      Reverting in any hook reverts the entire redemption.
 */
interface ICaveatEnforcer {
    function beforeAllHook(
        bytes calldata _terms,
        bytes calldata _args,
        ModeCode _mode,
        bytes calldata _executionCalldata,
        bytes32 _delegationHash,
        address _delegator,
        address _redeemer
    ) external;

    function beforeHook(
        bytes calldata _terms,
        bytes calldata _args,
        ModeCode _mode,
        bytes calldata _executionCalldata,
        bytes32 _delegationHash,
        address _delegator,
        address _redeemer
    ) external;

    function afterHook(
        bytes calldata _terms,
        bytes calldata _args,
        ModeCode _mode,
        bytes calldata _executionCalldata,
        bytes32 _delegationHash,
        address _delegator,
        address _redeemer
    ) external;

    function afterAllHook(
        bytes calldata _terms,
        bytes calldata _args,
        ModeCode _mode,
        bytes calldata _executionCalldata,
        bytes32 _delegationHash,
        address _delegator,
        address _redeemer
    ) external;
}
