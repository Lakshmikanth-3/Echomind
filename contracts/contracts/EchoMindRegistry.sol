// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";

/// @title EchoMindRegistry
/// @notice Creator onboarding and identity management for EchoMind.
///         Each wallet maps to one Creator. Handles must be globally unique.
contract EchoMindRegistry is Ownable {
    // ─── Types ────────────────────────────────────────────────────────────────

    struct Creator {
        address owner;
        string handle;
        string[] platforms;
        bytes32 visualIdentityHash; // IPFS CID hash of visual identity bundle
        bytes32 voiceIdentityHash;  // IPFS CID hash of voice identity bundle
        uint256 createdAt;
        bool exists;
    }

    // ─── State ────────────────────────────────────────────────────────────────

    mapping(address => Creator) public creators;
    mapping(bytes32 => address) public handleToCreator; // keccak256(handle) → address

    // ─── Events ───────────────────────────────────────────────────────────────

    event CreatorRegistered(
        address indexed creator,
        string handle,
        uint256 timestamp
    );
    event IdentityUpdated(
        address indexed creator,
        string domain,
        bytes32 newHash
    );
    event PlatformsUpdated(
        address indexed creator,
        string[] platforms
    );

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor() Ownable(msg.sender) {}

    // ─── External ─────────────────────────────────────────────────────────────

    /// @notice Register a new creator with a unique handle and initial platform list.
    /// @param handle   Global unique username (e.g. "@alice")
    /// @param platforms Array of platform identifiers (e.g. ["x","instagram"])
    function registerCreator(
        string calldata handle,
        string[] calldata platforms
    ) external {
        require(!creators[msg.sender].exists, "Already registered");
        bytes32 handleHash = keccak256(bytes(handle));
        require(
            handleToCreator[handleHash] == address(0),
            "Handle taken"
        );

        creators[msg.sender] = Creator({
            owner: msg.sender,
            handle: handle,
            platforms: platforms,
            visualIdentityHash: bytes32(0),
            voiceIdentityHash: bytes32(0),
            createdAt: block.timestamp,
            exists: true
        });
        handleToCreator[handleHash] = msg.sender;

        emit CreatorRegistered(msg.sender, handle, block.timestamp);
    }

    /// @notice Update the IPFS identity hash for a given domain.
    /// @param domain "visual" or "voice"
    /// @param newHash keccak256 of the IPFS CID string
    function updateIdentity(
        string calldata domain,
        bytes32 newHash
    ) external {
        require(creators[msg.sender].exists, "Not registered");
        bytes32 d = keccak256(bytes(domain));
        if (d == keccak256(bytes("visual"))) {
            creators[msg.sender].visualIdentityHash = newHash;
        } else if (d == keccak256(bytes("voice"))) {
            creators[msg.sender].voiceIdentityHash = newHash;
        } else {
            revert("Unknown domain: use 'visual' or 'voice'");
        }
        emit IdentityUpdated(msg.sender, domain, newHash);
    }

    /// @notice Overwrite the creator's platform list.
    function updatePlatforms(string[] calldata platforms) external {
        require(creators[msg.sender].exists, "Not registered");
        creators[msg.sender].platforms = platforms;
        emit PlatformsUpdated(msg.sender, platforms);
    }

    // ─── Views ────────────────────────────────────────────────────────────────

    /// @notice Returns the platforms array for a creator.
    function getCreatorPlatforms(
        address creator
    ) external view returns (string[] memory) {
        return creators[creator].platforms;
    }

    /// @notice Check if an address is a registered creator.
    function isRegistered(address creator) external view returns (bool) {
        return creators[creator].exists;
    }
}
