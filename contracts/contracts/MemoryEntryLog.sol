// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/// @title MemoryEntryLog
/// @notice Append-only, per-creator log of all brand memory entries.
///         No update or delete functions exist — immutability is by design.
///         Every write emits MemoryAppended, which The Graph indexes.
contract MemoryEntryLog {
    // ─── Enums ────────────────────────────────────────────────────────────────

    enum Modality {
        TEXT,   // 0
        VISUAL, // 1
        VIDEO,  // 2
        VOICE   // 3
    }

    enum MemoryCategory {
        // Text modality (0-4)
        TONE,
        BANNED_PHRASE,
        PREFERRED_STRUCTURE,
        APPROVED_EXAMPLE,
        REJECTED_EXAMPLE,
        // Visual modality (5-9)
        VISUAL_COLOR,
        VISUAL_TYPOGRAPHY,
        VISUAL_STYLE,
        VISUAL_COMPOSITION,
        VISUAL_ASPECT_RATIO,
        // Video modality (10-13)
        VIDEO_EDITING_STYLE,
        VIDEO_HOOK_STYLE,
        VIDEO_CAPTION_STYLE,
        VIDEO_TRANSITION_STYLE,
        // Voice modality (14-17)
        VOICE_SELECTION,
        VOICE_SPEED,
        VOICE_TONE,
        VOICE_LANGUAGE
    }

    // ─── Types ────────────────────────────────────────────────────────────────

    struct MemoryEntry {
        uint256 id;
        address creator;
        uint256 version;
        Modality modality;
        MemoryCategory category;
        string format;           // e.g. "x_thread", "instagram"
        string content;          // the actual memory text
        uint256 sourceAssetId;   // attestation ID that triggered this memory (0 = manual)
        string sourceAssetType;  // "text"|"image"|"video"|"audio"|""
        uint256 createdAt;
    }

    // ─── State ────────────────────────────────────────────────────────────────

    mapping(address => MemoryEntry[]) private _creatorMemory;
    mapping(address => uint256) public memoryVersion;  // per-creator monotonic counter
    uint256 public totalEntries;                        // global counter

    // ─── Events ───────────────────────────────────────────────────────────────

    /// @dev This event is the source of truth for The Graph indexing.
    event MemoryAppended(
        address indexed creator,
        uint256 indexed version,
        Modality indexed modality,
        MemoryCategory category,
        string content,
        uint256 timestamp
    );

    // ─── External ─────────────────────────────────────────────────────────────

    /// @notice Append a new memory entry. Only the creator can write to their own log.
    /// @return entryId Global entry ID
    function appendMemory(
        Modality modality,
        MemoryCategory category,
        string calldata format,
        string calldata content,
        uint256 sourceAssetId,
        string calldata sourceAssetType
    ) external returns (uint256 entryId) {
        require(bytes(content).length > 0, "Content cannot be empty");

        uint256 version = ++memoryVersion[msg.sender];
        entryId = totalEntries++;

        _creatorMemory[msg.sender].push(
            MemoryEntry({
                id: entryId,
                creator: msg.sender,
                version: version,
                modality: modality,
                category: category,
                format: format,
                content: content,
                sourceAssetId: sourceAssetId,
                sourceAssetType: sourceAssetType,
                createdAt: block.timestamp
            })
        );

        emit MemoryAppended(
            msg.sender,
            version,
            modality,
            category,
            content,
            block.timestamp
        );
    }

    // ─── Views ────────────────────────────────────────────────────────────────

    /// @notice Return all memory entries for a creator.
    function getMemories(
        address creator
    ) external view returns (MemoryEntry[] memory) {
        return _creatorMemory[creator];
    }

    /// @notice Return a single memory entry by creator and 0-based index.
    function getMemoryAt(
        address creator,
        uint256 index
    ) external view returns (MemoryEntry memory) {
        require(index < _creatorMemory[creator].length, "Out of bounds");
        return _creatorMemory[creator][index];
    }

    /// @notice Number of memory entries for a creator.
    function getMemoryCount(
        address creator
    ) external view returns (uint256) {
        return _creatorMemory[creator].length;
    }
}
