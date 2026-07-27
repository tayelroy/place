// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PlaceToken ($PLACE)
 * @notice Native ERC-20 utility and governance token for the $place ecosystem on Robinhood Chain.
 */
contract PlaceToken is ERC20, Ownable {
    constructor(uint256 initialSupply) ERC20("Place Token", "PLACE") Ownable(msg.sender) {
        _mint(msg.sender, initialSupply);
    }

    /**
     * @notice Mint new PLACE tokens (restricted to owner/minter)
     * @param to Destination address
     * @param amount Amount to mint
     */
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
