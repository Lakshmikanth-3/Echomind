// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title ContentItemNFT
/// @notice Each piece of source content ingested into EchoMind is minted as
///         an ERC-721 NFT. The NFT serves as the provenance anchor for all
///         generated assets that derive from it.
contract ContentItemNFT is ERC721Enumerable, Ownable {
    // ─── Types ────────────────────────────────────────────────────────────────

    struct ContentItem {
        uint256 id;
        address creator;
        string sourceType;        // "url" | "text" | "file" | "social"
        bytes32 contentHash;      // keccak256 of raw source content
        bytes32 understandingHash; // keccak256 of IPFS CID of LLM understanding JSON
        uint256 createdAt;
        bool archived;
    }

    // ─── State ────────────────────────────────────────────────────────────────

    mapping(uint256 => ContentItem) public contentItems;
    mapping(uint256 => string) private _tokenURIs;
    uint256 private _nextTokenId;

    // ─── Events ───────────────────────────────────────────────────────────────

    event ContentItemMinted(
        uint256 indexed tokenId,
        address indexed creator,
        string sourceType,
        bytes32 contentHash
    );
    event UnderstandingUpdated(
        uint256 indexed tokenId,
        bytes32 understandingHash
    );
    event ContentArchived(uint256 indexed tokenId);

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor() ERC721("EchoMind Content", "EMCONTENT") Ownable(msg.sender) {}

    // ─── External ─────────────────────────────────────────────────────────────

    /// @notice Mint a content item NFT for the caller.
    /// @param sourceType   Type of source material
    /// @param contentHash  keccak256 of raw source content bytes
    /// @param _tokenURI    IPFS URI for the token metadata JSON
    /// @return tokenId     The newly minted token ID
    function mintContentItem(
        string calldata sourceType,
        bytes32 contentHash,
        string calldata _tokenURI
    ) external returns (uint256 tokenId) {
        tokenId = _nextTokenId++;
        _safeMint(msg.sender, tokenId);
        _tokenURIs[tokenId] = _tokenURI;

        contentItems[tokenId] = ContentItem({
            id: tokenId,
            creator: msg.sender,
            sourceType: sourceType,
            contentHash: contentHash,
            understandingHash: bytes32(0),
            createdAt: block.timestamp,
            archived: false
        });

        emit ContentItemMinted(tokenId, msg.sender, sourceType, contentHash);
    }

    /// @notice Store the IPFS understanding hash after LLM analysis completes.
    function updateUnderstanding(
        uint256 tokenId,
        bytes32 understandingHash
    ) external {
        require(ownerOf(tokenId) == msg.sender, "Not token owner");
        contentItems[tokenId].understandingHash = understandingHash;
        emit UnderstandingUpdated(tokenId, understandingHash);
    }

    /// @notice Soft-archive a content item (still on-chain, just flagged).
    function archiveContent(uint256 tokenId) external {
        require(ownerOf(tokenId) == msg.sender, "Not token owner");
        contentItems[tokenId].archived = true;
        emit ContentArchived(tokenId);
    }

    // ─── Overrides ────────────────────────────────────────────────────────────

    function tokenURI(
        uint256 tokenId
    ) public view override returns (string memory) {
        require(_ownerOf(tokenId) != address(0), "ERC721: invalid token ID");
        return _tokenURIs[tokenId];
    }
}
