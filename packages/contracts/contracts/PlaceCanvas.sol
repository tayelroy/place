// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title PlaceCanvas
 * @notice Real-time 1000x1000 multiplayer collaborative canvas on Robinhood Chain L2.
 * Supports gasless pixel placement via EIP-712 off-chain signatures & relayer batch execution,
 * token CA verification (`isContract`), and $PLACE staking cooldown/batch privileges.
 */
contract PlaceCanvas is EIP712, Ownable {
    using SafeERC20 for IERC20;

    // Grid Dimensions
    uint16 public constant GRID_WIDTH = 1000;
    uint16 public constant GRID_HEIGHT = 1000;

    // Native $PLACE Token Contract
    IERC20 public immutable placeToken;

    // Staking Privileges & Cooldown Tiers
    uint256 public constant TIER_1_THRESHOLD = 100 * 10**18;    // 100 $PLACE
    uint256 public constant TIER_2_THRESHOLD = 1_000 * 10**18;  // 1,000 $PLACE
    uint256 public constant TIER_3_THRESHOLD = 10_000 * 10**18; // 10,000 $PLACE

    uint256 public constant TIER_0_COOLDOWN = 300 seconds; // 5 minutes
    uint256 public constant TIER_1_COOLDOWN = 120 seconds; // 2 minutes
    uint256 public constant TIER_2_COOLDOWN = 30 seconds;  // 30 seconds
    uint256 public constant TIER_3_COOLDOWN = 0 seconds;   // Instant

    uint256 public constant TIER_0_MAX_BATCH = 1;
    uint256 public constant TIER_1_MAX_BATCH = 5;
    uint256 public constant TIER_2_MAX_BATCH = 20;
    uint256 public constant TIER_3_MAX_BATCH = 50;

    // EIP-712 Typehashes
    bytes32 public constant PIXEL_PLACEMENT_TYPEHASH = keccak256(
        "PixelPlacement(address painter,uint16 x,uint16 y,uint24 color,address tokenCA,uint256 nonce,uint256 deadline)"
    );

    bytes32 public constant BATCH_PLACEMENT_TYPEHASH = keccak256(
        "BatchPlacement(address painter,uint16[] xs,uint16[] ys,uint24[] colors,address tokenCA,uint256 nonce,uint256 deadline)"
    );

    // Pixel State Structure
    struct Pixel {
        address painter;
        uint24 color;
        address tokenCA;
        uint48 placedAt;
    }

    // Single Placement Request (for Relayer)
    struct PlacementRequest {
        address painter;
        uint16 x;
        uint16 y;
        uint24 color;
        address tokenCA;
        uint256 nonce;
        uint256 deadline;
        bytes signature;
    }

    // Multi-pixel Batch Placement Request for a single painter
    struct BatchPlacementRequest {
        address painter;
        uint16[] xs;
        uint16[] ys;
        uint24[] colors;
        address tokenCA;
        uint256 nonce;
        uint256 deadline;
        bytes signature;
    }

    // Storage Mappings
    mapping(uint32 => Pixel) private _canvas;
    mapping(address => uint256) public stakedBalance;
    mapping(address => uint256) public lastPlacementTimestamp;
    mapping(address => uint256) public nonces;

    // Events
    event PixelPlaced(
        address indexed painter,
        uint16 x,
        uint16 y,
        uint24 color,
        address indexed tokenCA,
        uint256 nonce
    );
    event Staked(address indexed user, uint256 amount, uint256 totalStaked);
    event Unstaked(address indexed user, uint256 amount, uint256 remainingStaked);

    // Custom Errors
    error InvalidCoordinates(uint16 x, uint16 y);
    error InvalidTokenContract(address tokenCA);
    error CooldownNotElapsed(address painter, uint256 remainingSeconds);
    error ExceedsMaxBatchSize(uint256 requestedSize, uint256 maxAllowed);
    error SignatureExpired(uint256 deadline);
    error InvalidNonce(address painter, uint256 expectedNonce, uint256 providedNonce);
    error InvalidSignature();
    error ArrayLengthMismatch();
    error ZeroAmount();
    error InsufficientStakedBalance();

    constructor(address _placeToken) EIP712("PlaceCanvas", "1") Ownable(msg.sender) {
        require(_placeToken != address(0), "Invalid token address");
        placeToken = IERC20(_placeToken);
    }

    // ==========================================
    // STAKING INTERFACE
    // ==========================================

    /**
     * @notice Stake $PLACE tokens to lower placement cooldown and increase batch limits.
     * @param amount Quantity of $PLACE tokens to stake.
     */
    function stake(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        placeToken.safeTransferFrom(msg.sender, address(this), amount);
        stakedBalance[msg.sender] += amount;
        emit Staked(msg.sender, amount, stakedBalance[msg.sender]);
    }

    /**
     * @notice Unstake $PLACE tokens.
     * @param amount Quantity of $PLACE tokens to unstake.
     */
    function unstake(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        if (stakedBalance[msg.sender] < amount) revert InsufficientStakedBalance();
        stakedBalance[msg.sender] -= amount;
        placeToken.safeTransfer(msg.sender, amount);
        emit Unstaked(msg.sender, amount, stakedBalance[msg.sender]);
    }

    /**
     * @notice Get user cooldown duration and max batch capacity based on staked $PLACE balance.
     * @param painter User address.
     * @return cooldown Cooldown period in seconds.
     * @return maxBatch Maximum number of pixels allowable in one placement cycle/batch.
     */
    function getCooldownAndBatchLimit(address painter) public view returns (uint256 cooldown, uint256 maxBatch) {
        uint256 staked = stakedBalance[painter];
        if (staked >= TIER_3_THRESHOLD) {
            return (TIER_3_COOLDOWN, TIER_3_MAX_BATCH);
        } else if (staked >= TIER_2_THRESHOLD) {
            return (TIER_2_COOLDOWN, TIER_2_MAX_BATCH);
        } else if (staked >= TIER_1_THRESHOLD) {
            return (TIER_1_COOLDOWN, TIER_1_MAX_BATCH);
        } else {
            return (TIER_0_COOLDOWN, TIER_0_MAX_BATCH);
        }
    }

    // ==========================================
    // DIRECT PLACEMENT FUNCTIONS
    // ==========================================

    /**
     * @notice Directly place a single pixel on the canvas (msg.sender).
     */
    function placePixel(
        uint16 x,
        uint16 y,
        uint24 color,
        address tokenCA
    ) external {
        _checkAndUpdateCooldown(msg.sender, 1);
        _validateAndPlacePixel(msg.sender, x, y, color, tokenCA, 0);
    }

    /**
     * @notice Directly place a batch of pixels on the canvas (msg.sender).
     */
    function placePixelsBatch(
        uint16[] calldata xs,
        uint16[] calldata ys,
        uint24[] calldata colors,
        address tokenCA
    ) external {
        if (xs.length != ys.length || xs.length != colors.length) revert ArrayLengthMismatch();
        _checkAndUpdateCooldown(msg.sender, xs.length);
        for (uint256 i = 0; i < xs.length; i++) {
            _validateAndPlacePixel(msg.sender, xs[i], ys[i], colors[i], tokenCA, 0);
        }
    }

    // ==========================================
    // EIP-712 RELAYED PLACEMENT FUNCTIONS
    // ==========================================

    /**
     * @notice Execute a single gasless pixel placement via EIP-712 signature.
     * Called by off-chain Relayer.
     */
    function executeRelayedPlacement(PlacementRequest calldata req) public returns (bool) {
        if (block.timestamp > req.deadline) revert SignatureExpired(req.deadline);
        if (req.nonce != nonces[req.painter]) revert InvalidNonce(req.painter, nonces[req.painter], req.nonce);

        bytes32 structHash = keccak256(
            abi.encode(
                PIXEL_PLACEMENT_TYPEHASH,
                req.painter,
                req.x,
                req.y,
                req.color,
                req.tokenCA,
                req.nonce,
                req.deadline
            )
        );
        bytes32 digest = _hashTypedDataV4(structHash);
        address recovered = ECDSA.recover(digest, req.signature);
        if (recovered != req.painter || recovered == address(0)) revert InvalidSignature();

        nonces[req.painter]++;
        _checkAndUpdateCooldown(req.painter, 1);
        _validateAndPlacePixel(req.painter, req.x, req.y, req.color, req.tokenCA, req.nonce);
        return true;
    }

    /**
     * @notice Execute a batch of single pixel placements from multiple users in one relayer transaction.
     */
    function executeBatchRelayedPlacements(PlacementRequest[] calldata requests) external {
        for (uint256 i = 0; i < requests.length; i++) {
            executeRelayedPlacement(requests[i]);
        }
    }

    /**
     * @notice Execute a multi-pixel batch placement for a single painter via one EIP-712 signature.
     */
    function executeRelayedBatchPlacement(BatchPlacementRequest calldata req) external returns (bool) {
        if (req.xs.length != req.ys.length || req.xs.length != req.colors.length) revert ArrayLengthMismatch();
        if (block.timestamp > req.deadline) revert SignatureExpired(req.deadline);
        if (req.nonce != nonces[req.painter]) revert InvalidNonce(req.painter, nonces[req.painter], req.nonce);

        bytes32 xsHash = keccak256(abi.encodePacked(req.xs));
        bytes32 ysHash = keccak256(abi.encodePacked(req.ys));
        bytes32 colorsHash = keccak256(abi.encodePacked(req.colors));

        bytes32 structHash = keccak256(
            abi.encode(
                BATCH_PLACEMENT_TYPEHASH,
                req.painter,
                xsHash,
                ysHash,
                colorsHash,
                req.tokenCA,
                req.nonce,
                req.deadline
            )
        );

        bytes32 digest = _hashTypedDataV4(structHash);
        address recovered = ECDSA.recover(digest, req.signature);
        if (recovered != req.painter || recovered == address(0)) revert InvalidSignature();

        nonces[req.painter]++;
        _checkAndUpdateCooldown(req.painter, req.xs.length);

        for (uint256 i = 0; i < req.xs.length; i++) {
            _validateAndPlacePixel(req.painter, req.xs[i], req.ys[i], req.colors[i], req.tokenCA, req.nonce);
        }
        return true;
    }

    // ==========================================
    // INTERNAL HELPERS
    // ==========================================

    function _validateAndPlacePixel(
        address painter,
        uint16 x,
        uint16 y,
        uint24 color,
        address tokenCA,
        uint256 nonce
    ) internal {
        if (x >= GRID_WIDTH || y >= GRID_HEIGHT) revert InvalidCoordinates(x, y);
        if (tokenCA.code.length == 0) revert InvalidTokenContract(tokenCA);

        uint32 index = uint32(x) + uint32(y) * GRID_WIDTH;
        _canvas[index] = Pixel({
            painter: painter,
            color: color,
            tokenCA: tokenCA,
            placedAt: uint48(block.timestamp)
        });

        emit PixelPlaced(painter, x, y, color, tokenCA, nonce);
    }

    function _checkAndUpdateCooldown(address painter, uint256 pixelCount) internal {
        (uint256 cooldown, uint256 maxBatch) = getCooldownAndBatchLimit(painter);
        if (pixelCount > maxBatch) revert ExceedsMaxBatchSize(pixelCount, maxBatch);

        uint256 lastPlaced = lastPlacementTimestamp[painter];
        if (lastPlaced != 0 && cooldown > 0) {
            uint256 elapsed = block.timestamp - lastPlaced;
            if (elapsed < cooldown) {
                revert CooldownNotElapsed(painter, cooldown - elapsed);
            }
        }
        lastPlacementTimestamp[painter] = block.timestamp;
    }

    // ==========================================
    // VIEW FUNCTIONS
    // ==========================================

    /**
     * @notice Get pixel data at coordinates (x, y).
     */
    function getPixel(uint16 x, uint16 y) external view returns (Pixel memory) {
        if (x >= GRID_WIDTH || y >= GRID_HEIGHT) revert InvalidCoordinates(x, y);
        uint32 index = uint32(x) + uint32(y) * GRID_WIDTH;
        return _canvas[index];
    }

    /**
     * @notice Get batch pixel data at requested coordinates.
     */
    function getPixels(uint16[] calldata xs, uint16[] calldata ys) external view returns (Pixel[] memory) {
        if (xs.length != ys.length) revert ArrayLengthMismatch();
        Pixel[] memory result = new Pixel[](xs.length);
        for (uint256 i = 0; i < xs.length; i++) {
            if (xs[i] >= GRID_WIDTH || ys[i] >= GRID_HEIGHT) revert InvalidCoordinates(xs[i], ys[i]);
            uint32 index = uint32(xs[i]) + uint32(ys[i]) * GRID_WIDTH;
            result[i] = _canvas[index];
        }
        return result;
    }

    /**
     * @notice Return EIP-712 domain separator hash.
     */
    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
}
