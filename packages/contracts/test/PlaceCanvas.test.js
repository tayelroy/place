const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("PlaceCanvas Smart Contract & EIP-712 Engine", function () {
  let owner, painter1, painter2, relayer, eoaTokenCA;
  let placeToken, placeCanvas, mockTokenCA;

  const GRID_WIDTH = 1000;
  const GRID_HEIGHT = 1000;

  beforeEach(async function () {
    [owner, painter1, painter2, relayer, eoaTokenCA] = await ethers.getSigners();

    // Deploy native $PLACE token
    const PlaceTokenFactory = await ethers.getContractFactory("PlaceToken");
    placeToken = await PlaceTokenFactory.deploy(ethers.parseEther("1000000"));
    await placeToken.waitForDeployment();

    // Deploy mock ERC-20 token to serve as a valid contract address CA on Robinhood Chain
    const MockERC20Factory = await ethers.getContractFactory("MockERC20");
    mockTokenCA = await MockERC20Factory.deploy("Robinhood Meme Token", "RHMM");
    await mockTokenCA.waitForDeployment();

    // Deploy PlaceCanvas
    const PlaceCanvasFactory = await ethers.getContractFactory("PlaceCanvas");
    placeCanvas = await PlaceCanvasFactory.deploy(await placeToken.getAddress());
    await placeCanvas.waitForDeployment();

    // Fund painter1 & painter2 with $PLACE tokens for staking tests
    await placeToken.transfer(painter1.address, ethers.parseEther("20000"));
    await placeToken.transfer(painter2.address, ethers.parseEther("20000"));
  });

  describe("Deployment & Configuration", function () {
    it("should initialize with correct grid dimensions and token contract", async function () {
      expect(await placeCanvas.GRID_WIDTH()).to.equal(GRID_WIDTH);
      expect(await placeCanvas.GRID_HEIGHT()).to.equal(GRID_HEIGHT);
      expect(await placeCanvas.placeToken()).to.equal(await placeToken.getAddress());
    });
  });

  describe("Token Contract CA Check (`isContract`)", function () {
    it("should allow placement when tokenCA is a contract address", async function () {
      const mockCAAddress = await mockTokenCA.getAddress();
      await expect(
        placeCanvas.connect(painter1).placePixel(10, 20, 0xff0000, mockCAAddress)
      ).to.emit(placeCanvas, "PixelPlaced")
        .withArgs(painter1.address, 10, 20, 0xff0000, mockCAAddress, 0);

      const pixel = await placeCanvas.getPixel(10, 20);
      expect(pixel.painter).to.equal(painter1.address);
      expect(pixel.color).to.equal(0xff0000);
      expect(pixel.tokenCA).to.equal(mockCAAddress);
    });

    it("should revert with InvalidTokenContract if tokenCA is an EOA (code.length == 0)", async function () {
      await expect(
        placeCanvas.connect(painter1).placePixel(10, 20, 0xff0000, eoaTokenCA.address)
      ).to.be.revertedWithCustomError(placeCanvas, "InvalidTokenContract")
        .withArgs(eoaTokenCA.address);
    });
  });

  describe("Grid Coordinates Validation", function () {
    it("should revert if x or y is out of bounds", async function () {
      const mockCAAddress = await mockTokenCA.getAddress();
      await expect(
        placeCanvas.connect(painter1).placePixel(1000, 20, 0xff0000, mockCAAddress)
      ).to.be.revertedWithCustomError(placeCanvas, "InvalidCoordinates")
        .withArgs(1000, 20);

      await expect(
        placeCanvas.connect(painter1).placePixel(20, 1000, 0xff0000, mockCAAddress)
      ).to.be.revertedWithCustomError(placeCanvas, "InvalidCoordinates")
        .withArgs(20, 1000);
    });
  });

  describe("Staking Interface & Dynamic Cooldown / Batch Limits", function () {
    it("should allow staking and unstaking $PLACE tokens", async function () {
      const canvasAddr = await placeCanvas.getAddress();
      const stakeAmount = ethers.parseEther("500");

      await placeToken.connect(painter1).approve(canvasAddr, stakeAmount);
      await expect(placeCanvas.connect(painter1).stake(stakeAmount))
        .to.emit(placeCanvas, "Staked")
        .withArgs(painter1.address, stakeAmount, stakeAmount);

      expect(await placeCanvas.stakedBalance(painter1.address)).to.equal(stakeAmount);

      // Unstake half
      const unstakeAmount = ethers.parseEther("200");
      await expect(placeCanvas.connect(painter1).unstake(unstakeAmount))
        .to.emit(placeCanvas, "Unstaked")
        .withArgs(painter1.address, unstakeAmount, ethers.parseEther("300"));

      expect(await placeCanvas.stakedBalance(painter1.address)).to.equal(ethers.parseEther("300"));
    });

    it("should correctly compute tier cooldowns and max batch sizes", async function () {
      const canvasAddr = await placeCanvas.getAddress();

      // Tier 0 (0 staked): 300s cooldown, max 1 batch
      let [cooldown, maxBatch] = await placeCanvas.getCooldownAndBatchLimit(painter1.address);
      expect(cooldown).to.equal(300);
      expect(maxBatch).to.equal(1);

      // Tier 1 (100 staked): 120s cooldown, max 5 batch
      await placeToken.connect(painter1).approve(canvasAddr, ethers.parseEther("100"));
      await placeCanvas.connect(painter1).stake(ethers.parseEther("100"));
      [cooldown, maxBatch] = await placeCanvas.getCooldownAndBatchLimit(painter1.address);
      expect(cooldown).to.equal(120);
      expect(maxBatch).to.equal(5);

      // Tier 2 (1,000 staked): 30s cooldown, max 20 batch
      await placeToken.connect(painter1).approve(canvasAddr, ethers.parseEther("900"));
      await placeCanvas.connect(painter1).stake(ethers.parseEther("900"));
      [cooldown, maxBatch] = await placeCanvas.getCooldownAndBatchLimit(painter1.address);
      expect(cooldown).to.equal(30);
      expect(maxBatch).to.equal(20);

      // Tier 3 (10,000 staked): 0s cooldown, max 50 batch
      await placeToken.connect(painter1).approve(canvasAddr, ethers.parseEther("9000"));
      await placeCanvas.connect(painter1).stake(ethers.parseEther("9000"));
      [cooldown, maxBatch] = await placeCanvas.getCooldownAndBatchLimit(painter1.address);
      expect(cooldown).to.equal(0);
      expect(maxBatch).to.equal(50);
    });

    it("should enforce cooldown invariants for Tier 0 painters", async function () {
      const mockCAAddress = await mockTokenCA.getAddress();

      // First placement succeeds
      await placeCanvas.connect(painter1).placePixel(5, 5, 0x00ff00, mockCAAddress);

      // Immediate second placement fails due to 300s cooldown
      await expect(
        placeCanvas.connect(painter1).placePixel(6, 6, 0x00ff00, mockCAAddress)
      ).to.be.revertedWithCustomError(placeCanvas, "CooldownNotElapsed");

      // Advance time by 301 seconds
      await time.increase(301);

      // Second placement now succeeds
      await expect(
        placeCanvas.connect(painter1).placePixel(6, 6, 0x00ff00, mockCAAddress)
      ).to.emit(placeCanvas, "PixelPlaced");
    });

    it("should enforce max batch limits according to user staking tier", async function () {
      const mockCAAddress = await mockTokenCA.getAddress();

      // Tier 0 limit is 1. Trying to place 2 pixels at once fails
      await expect(
        placeCanvas.connect(painter1).placePixelsBatch([1, 2], [1, 2], [0x123456, 0x654321], mockCAAddress)
      ).to.be.revertedWithCustomError(placeCanvas, "ExceedsMaxBatchSize")
        .withArgs(2, 1);
    });
  });

  describe("EIP-712 Gasless Off-Chain Signature Verification & Relayer Execution", function () {
    let domain;

    const types = {
      PixelPlacement: [
        { name: "painter", type: "address" },
        { name: "x", type: "uint16" },
        { name: "y", type: "uint16" },
        { name: "color", type: "uint24" },
        { name: "tokenCA", type: "address" },
        { name: "nonce", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    };

    beforeEach(async function () {
      const canvasAddr = await placeCanvas.getAddress();
      const network = await ethers.provider.getNetwork();
      domain = {
        name: "PlaceCanvas",
        version: "1",
        chainId: network.chainId,
        verifyingContract: canvasAddr,
      };
    });

    it("should verify valid EIP-712 signature and execute single relayed placement", async function () {
      const mockCAAddress = await mockTokenCA.getAddress();
      const nonce = await placeCanvas.nonces(painter1.address);
      const latestTime = await time.latest();
      const deadline = latestTime + 3600;

      const value = {
        painter: painter1.address,
        x: 100,
        y: 200,
        color: 0x0000ff,
        tokenCA: mockCAAddress,
        nonce: nonce,
        deadline: deadline,
      };

      const signature = await painter1.signTypedData(domain, types, value);

      const request = {
        painter: painter1.address,
        x: 100,
        y: 200,
        color: 0x0000ff,
        tokenCA: mockCAAddress,
        nonce: nonce,
        deadline: deadline,
        signature: signature,
      };

      // Relayer submits transaction on behalf of painter1
      await expect(placeCanvas.connect(relayer).executeRelayedPlacement(request))
        .to.emit(placeCanvas, "PixelPlaced")
        .withArgs(painter1.address, 100, 200, 0x0000ff, mockCAAddress, nonce);

      expect(await placeCanvas.nonces(painter1.address)).to.equal(nonce + 1n);

      const pixel = await placeCanvas.getPixel(100, 200);
      expect(pixel.painter).to.equal(painter1.address);
    });

    it("should reject tampered signature in EIP-712 payload", async function () {
      const mockCAAddress = await mockTokenCA.getAddress();
      const nonce = await placeCanvas.nonces(painter1.address);
      const latestTime = await time.latest();
      const deadline = latestTime + 3600;

      const value = {
        painter: painter1.address,
        x: 100,
        y: 200,
        color: 0x0000ff,
        tokenCA: mockCAAddress,
        nonce: nonce,
        deadline: deadline,
      };

      const signature = await painter1.signTypedData(domain, types, value);

      // Relayer tries to tamper with coordinate x to 101
      const tamperedRequest = {
        painter: painter1.address,
        x: 101, // Tampered!
        y: 200,
        color: 0x0000ff,
        tokenCA: mockCAAddress,
        nonce: nonce,
        deadline: deadline,
        signature: signature,
      };

      await expect(
        placeCanvas.connect(relayer).executeRelayedPlacement(tamperedRequest)
      ).to.be.revertedWithCustomError(placeCanvas, "InvalidSignature");
    });

    it("should reject expired signatures", async function () {
      const mockCAAddress = await mockTokenCA.getAddress();
      const nonce = await placeCanvas.nonces(painter1.address);
      const latestTime = await time.latest();
      const expiredDeadline = latestTime - 10;

      const value = {
        painter: painter1.address,
        x: 50,
        y: 50,
        color: 0xffffff,
        tokenCA: mockCAAddress,
        nonce: nonce,
        deadline: expiredDeadline,
      };

      const signature = await painter1.signTypedData(domain, types, value);

      const request = {
        painter: painter1.address,
        x: 50,
        y: 50,
        color: 0xffffff,
        tokenCA: mockCAAddress,
        nonce: nonce,
        deadline: expiredDeadline,
        signature: signature,
      };

      await expect(
        placeCanvas.connect(relayer).executeRelayedPlacement(request)
      ).to.be.revertedWithCustomError(placeCanvas, "SignatureExpired")
        .withArgs(expiredDeadline);
    });

    it("should execute batch of relayed placement requests from multiple painters", async function () {
      const mockCAAddress = await mockTokenCA.getAddress();
      const latestTime = await time.latest();
      const deadline = latestTime + 3600;

      // Painter 1 request
      const nonce1 = await placeCanvas.nonces(painter1.address);
      const val1 = { painter: painter1.address, x: 1, y: 1, color: 0x111111, tokenCA: mockCAAddress, nonce: nonce1, deadline };
      const sig1 = await painter1.signTypedData(domain, types, val1);
      const req1 = { ...val1, signature: sig1 };

      // Painter 2 request
      const nonce2 = await placeCanvas.nonces(painter2.address);
      const val2 = { painter: painter2.address, x: 2, y: 2, color: 0x222222, tokenCA: mockCAAddress, nonce: nonce2, deadline };
      const sig2 = await painter2.signTypedData(domain, types, val2);
      const req2 = { ...val2, signature: sig2 };

      await placeCanvas.connect(relayer).executeBatchRelayedPlacements([req1, req2]);

      const px1 = await placeCanvas.getPixel(1, 1);
      const px2 = await placeCanvas.getPixel(2, 2);
      expect(px1.painter).to.equal(painter1.address);
      expect(px2.painter).to.equal(painter2.address);
    });

    it("should verify and execute multi-pixel batch placement for a staker via executeRelayedBatchPlacement", async function () {
      const canvasAddr = await placeCanvas.getAddress();
      const mockCAAddress = await mockTokenCA.getAddress();

      // Stake 100 $PLACE to reach Tier 1 (maxBatch = 5)
      await placeToken.connect(painter1).approve(canvasAddr, ethers.parseEther("100"));
      await placeCanvas.connect(painter1).stake(ethers.parseEther("100"));

      const batchTypes = {
        BatchPlacement: [
          { name: "painter", type: "address" },
          { name: "xs", type: "uint16[]" },
          { name: "ys", type: "uint16[]" },
          { name: "colors", type: "uint24[]" },
          { name: "tokenCA", type: "address" },
          { name: "nonce", type: "uint256" },
          { name: "deadline", type: "uint256" },
        ],
      };

      const nonce = await placeCanvas.nonces(painter1.address);
      const latestTime = await time.latest();
      const deadline = latestTime + 3600;
      const xs = [10, 11, 12];
      const ys = [20, 21, 22];
      const colors = [0x111111, 0x222222, 0x333333];

      const val = {
        painter: painter1.address,
        xs: xs,
        ys: ys,
        colors: colors,
        tokenCA: mockCAAddress,
        nonce: nonce,
        deadline: deadline,
      };

      const signature = await painter1.signTypedData(domain, batchTypes, val);
      const req = { ...val, signature };

      await placeCanvas.connect(relayer).executeRelayedBatchPlacement(req);

      const pixels = await placeCanvas.getPixels(xs, ys);
      expect(pixels[0].color).to.equal(0x111111);
      expect(pixels[1].color).to.equal(0x222222);
      expect(pixels[2].color).to.equal(0x333333);
      expect(pixels[0].painter).to.equal(painter1.address);
    });
  });

  describe("Batch Retrieval", function () {
    it("should retrieve multiple pixels via getPixels", async function () {
      const mockCAAddress = await mockTokenCA.getAddress();
      await placeCanvas.connect(painter1).placePixel(10, 10, 0xaaaaaa, mockCAAddress);

      await time.increase(301);
      await placeCanvas.connect(painter1).placePixel(20, 20, 0xbbbbbb, mockCAAddress);

      const pixels = await placeCanvas.getPixels([10, 20], [10, 20]);
      expect(pixels.length).to.equal(2);
      expect(pixels[0].color).to.equal(0xaaaaaa);
      expect(pixels[1].color).to.equal(0xbbbbbb);
    });
  });
});
