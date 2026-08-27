// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/// @title FeedbackRegistry
/// @notice Immutable on-chain record of creator feedback on generated assets.
///         Each record links back to the MemoryEntry that was derived from it,
///         closing the loop from generation → feedback → memory.
contract FeedbackRegistry {
    // ─── Enums ────────────────────────────────────────────────────────────────

    enum AssetType {
        TEXT,  // 0
        IMAGE, // 1
        VIDEO, // 2
        AUDIO  // 3
    }

    // ─── Types ────────────────────────────────────────────────────────────────

    struct Feedback {
        uint256 id;
        address creator;
        uint256 assetId;              // AssetAttestation ID
        AssetType assetType;
        string feedbackType;          // "approve" | "reject" | "edit"
        string note;                  // Optional creator note
        uint256 resultingMemoryEntryId; // MemoryEntry ID created as consequence
        uint256 createdAt;
    }

    // ─── State ────────────────────────────────────────────────────────────────

    mapping(uint256 => Feedback) public feedbackEntries;
    mapping(address => uint256[]) public creatorFeedback;
    uint256 public feedbackCounter;

    // ─── Events ───────────────────────────────────────────────────────────────

    event FeedbackSubmitted(
        uint256 indexed feedbackId,
        address indexed creator,
        uint256 indexed assetId,
        string feedbackType,
        uint256 resultingMemoryEntryId
    );

    // ─── External ─────────────────────────────────────────────────────────────

    /// @notice Submit feedback for a generated asset.
    /// @param assetId                AssetAttestation ID
    /// @param assetType              Type of the asset
    /// @param feedbackType           Must be "approve", "reject", or "edit"
    /// @param note                   Optional text note
    /// @param resultingMemoryEntryId MemoryEntryLog entry ID derived from this feedback
    /// @return feedbackId            Newly created feedback record ID
    function submitFeedback(
        uint256 assetId,
        AssetType assetType,
        string calldata feedbackType,
        string calldata note,
        uint256 resultingMemoryEntryId
    ) external returns (uint256 feedbackId) {
        bytes32 ft = keccak256(bytes(feedbackType));
        require(
            ft == keccak256(bytes("approve")) ||
            ft == keccak256(bytes("reject")) ||
            ft == keccak256(bytes("edit")),
            "feedbackType must be approve|reject|edit"
        );

        feedbackId = feedbackCounter++;
        feedbackEntries[feedbackId] = Feedback({
            id: feedbackId,
            creator: msg.sender,
            assetId: assetId,
            assetType: assetType,
            feedbackType: feedbackType,
            note: note,
            resultingMemoryEntryId: resultingMemoryEntryId,
            createdAt: block.timestamp
        });

        creatorFeedback[msg.sender].push(feedbackId);
        emit FeedbackSubmitted(
            feedbackId,
            msg.sender,
            assetId,
            feedbackType,
            resultingMemoryEntryId
        );
    }

    // ─── Views ────────────────────────────────────────────────────────────────

    function getCreatorFeedback(
        address creator
    ) external view returns (uint256[] memory) {
        return creatorFeedback[creator];
    }

    function getCreatorFeedbackCount(
        address creator
    ) external view returns (uint256) {
        return creatorFeedback[creator].length;
    }
}
