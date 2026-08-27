// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";

/// @title AssetAttestation
/// @notice On-chain attestations for every AI-generated media asset.
///         Only the designated oracle (off-chain worker) may create attestations.
contract AssetAttestation is Ownable {
    // ─── Enums ────────────────────────────────────────────────────────────────

    enum AssetType {
        TEXT,  // 0
        IMAGE, // 1
        VIDEO, // 2
        AUDIO  // 3
    }

    // ─── Types ────────────────────────────────────────────────────────────────

    struct Attestation {
        uint256 id;
        AssetType assetType;
        address creator;
        uint256 contentItemId;
        uint256 campaignId;
        bytes32 assetHash;      // keccak256 of IPFS CID string
        bytes32 metadataHash;   // keccak256 of metadata JSON IPFS CID
        string provider;        // "minds" | "openrouter" | "elevenlabs" | "ffmpeg"
        uint256 costWei;        // Approximate USD cost in wei-scaled units
        uint256 generatedAt;
        uint256[] memoryCitations; // MemoryEntry IDs used during generation
    }

    // ─── State ────────────────────────────────────────────────────────────────

    mapping(uint256 => Attestation) public attestations;
    mapping(address => uint256[]) public creatorAttestations;
    uint256 public attestationCounter;
    address public oracle;

    // ─── Events ───────────────────────────────────────────────────────────────

    event AssetAttested(
        uint256 indexed attestationId,
        address indexed creator,
        AssetType indexed assetType,
        bytes32 assetHash,
        string provider,
        uint256 generatedAt
    );
    event OracleUpdated(address indexed oldOracle, address indexed newOracle);

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor(address _oracle) Ownable(msg.sender) {
        oracle = _oracle;
        emit OracleUpdated(address(0), _oracle);
    }

    // ─── Modifiers ────────────────────────────────────────────────────────────

    modifier onlyOracle() {
        require(msg.sender == oracle, "Caller is not oracle");
        _;
    }

    // ─── External ─────────────────────────────────────────────────────────────

    /// @notice Attest a newly generated asset. Only callable by the oracle.
    function attestAsset(
        AssetType assetType,
        address creator,
        uint256 contentItemId,
        uint256 campaignId,
        bytes32 assetHash,
        bytes32 metadataHash,
        string calldata provider,
        uint256 costWei,
        uint256[] calldata memoryCitations
    ) external onlyOracle returns (uint256 attestationId) {
        attestationId = attestationCounter++;

        attestations[attestationId] = Attestation({
            id: attestationId,
            assetType: assetType,
            creator: creator,
            contentItemId: contentItemId,
            campaignId: campaignId,
            assetHash: assetHash,
            metadataHash: metadataHash,
            provider: provider,
            costWei: costWei,
            generatedAt: block.timestamp,
            memoryCitations: memoryCitations
        });

        creatorAttestations[creator].push(attestationId);

        emit AssetAttested(
            attestationId,
            creator,
            assetType,
            assetHash,
            provider,
            block.timestamp
        );
    }

    /// @notice Update the oracle address. Only owner can call.
    function setOracle(address _oracle) external onlyOwner {
        emit OracleUpdated(oracle, _oracle);
        oracle = _oracle;
    }

    // ─── Views ────────────────────────────────────────────────────────────────

    function getAttestationCitations(
        uint256 id
    ) external view returns (uint256[] memory) {
        return attestations[id].memoryCitations;
    }

    function getCreatorAttestations(
        address creator
    ) external view returns (uint256[] memory) {
        return creatorAttestations[creator];
    }

    function getCreatorAttestationCount(
        address creator
    ) external view returns (uint256) {
        return creatorAttestations[creator].length;
    }
}
