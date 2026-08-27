// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title GenerationOracle
/// @notice Stake-and-fulfill bridge between on-chain generation requests and
///         the off-chain AI generation worker. Callers stake MATIC; the oracle
///         fulfills with the actual cost and refunds the excess.
contract GenerationOracle is Ownable, ReentrancyGuard {
    // ─── Enums ────────────────────────────────────────────────────────────────

    enum AssetType {
        TEXT,  // 0
        IMAGE, // 1
        VIDEO, // 2
        AUDIO  // 3
    }

    // ─── Types ────────────────────────────────────────────────────────────────

    struct GenerationRequest {
        uint256 id;
        address creator;
        uint256 contentItemId;
        uint256 campaignId;
        AssetType assetType;
        string platform;
        bytes32 paramsHash;   // keccak256 of generation params JSON
        uint256 stakedWei;
        bool fulfilled;
        bytes32 resultHash;   // keccak256 of IPFS CID of result
        uint256 actualCostWei;
        uint256 createdAt;
        uint256 fulfilledAt;
    }

    // ─── State ────────────────────────────────────────────────────────────────

    mapping(uint256 => GenerationRequest) public requests;
    mapping(address => uint256[]) public creatorRequests;
    uint256 public requestCounter;
    address public oracle;
    uint256 public minStake = 0.001 ether; // Adjustable by owner

    // ─── Events ───────────────────────────────────────────────────────────────

    event GenerationRequested(
        uint256 indexed requestId,
        address indexed creator,
        AssetType indexed assetType,
        string platform,
        uint256 staked
    );
    event GenerationFulfilled(
        uint256 indexed requestId,
        bytes32 resultHash,
        uint256 actualCost,
        uint256 refunded
    );
    event OracleUpdated(address indexed oldOracle, address indexed newOracle);
    event MinStakeUpdated(uint256 oldStake, uint256 newStake);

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

    /// @notice Request a generation job. Must stake at least minStake MATIC.
    function requestGeneration(
        uint256 contentItemId,
        uint256 campaignId,
        AssetType assetType,
        string calldata platform,
        bytes32 paramsHash
    ) external payable returns (uint256 requestId) {
        require(msg.value >= minStake, "Stake below minimum");

        requestId = requestCounter++;
        requests[requestId] = GenerationRequest({
            id: requestId,
            creator: msg.sender,
            contentItemId: contentItemId,
            campaignId: campaignId,
            assetType: assetType,
            platform: platform,
            paramsHash: paramsHash,
            stakedWei: msg.value,
            fulfilled: false,
            resultHash: bytes32(0),
            actualCostWei: 0,
            createdAt: block.timestamp,
            fulfilledAt: 0
        });

        creatorRequests[msg.sender].push(requestId);
        emit GenerationRequested(requestId, msg.sender, assetType, platform, msg.value);
    }

    /// @notice Fulfill a generation request and refund excess stake.
    /// @param requestId     The request to fulfill
    /// @param resultHash    keccak256 of IPFS CID of the generated asset
    /// @param actualCostWei Actual cost deducted from stake (must <= staked)
    function fulfillGeneration(
        uint256 requestId,
        bytes32 resultHash,
        uint256 actualCostWei
    ) external onlyOracle nonReentrant {
        GenerationRequest storage req = requests[requestId];
        require(!req.fulfilled, "Already fulfilled");
        require(actualCostWei <= req.stakedWei, "Cost exceeds stake");

        req.fulfilled = true;
        req.resultHash = resultHash;
        req.actualCostWei = actualCostWei;
        req.fulfilledAt = block.timestamp;

        uint256 refund = req.stakedWei - actualCostWei;
        if (refund > 0) {
            (bool ok, ) = req.creator.call{value: refund}("");
            require(ok, "Refund transfer failed");
        }

        emit GenerationFulfilled(requestId, resultHash, actualCostWei, refund);
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    function setOracle(address _oracle) external onlyOwner {
        emit OracleUpdated(oracle, _oracle);
        oracle = _oracle;
    }

    function setMinStake(uint256 _minStake) external onlyOwner {
        emit MinStakeUpdated(minStake, _minStake);
        minStake = _minStake;
    }

    /// @notice Withdraw accumulated oracle fees (actual costs collected).
    function withdrawFees() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        require(balance > 0, "Nothing to withdraw");
        (bool ok, ) = owner().call{value: balance}("");
        require(ok, "Withdraw failed");
    }

    // ─── Views ────────────────────────────────────────────────────────────────

    function getCreatorRequests(
        address creator
    ) external view returns (uint256[] memory) {
        return creatorRequests[creator];
    }

    receive() external payable {}
}
