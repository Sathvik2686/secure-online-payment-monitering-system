// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract PaymentAuditRegistry {
    struct AuditRecord {
        bytes32 recordHash;
        bytes32 transactionIdHash;
        address submittedBy;
        uint8 riskScore;
        uint8 status;
        uint64 recordedAt;
    }

    mapping(bytes32 => AuditRecord) private records;
    bytes32[] private recordHashes;

    event PaymentAudited(
        bytes32 indexed recordHash,
        bytes32 indexed transactionIdHash,
        address indexed submittedBy,
        uint8 riskScore,
        uint8 status,
        uint64 recordedAt
    );

    error RecordAlreadyAnchored();
    error InvalidRecordHash();
    error InvalidRiskScore();
    error InvalidStatus();
    error RecordNotFound();

    function anchorPayment(
        bytes32 recordHash,
        bytes32 transactionIdHash,
        uint8 riskScore,
        uint8 status
    ) external returns (bytes32) {
        if (recordHash == bytes32(0)) revert InvalidRecordHash();
        if (transactionIdHash == bytes32(0)) revert InvalidRecordHash();
        if (riskScore > 100) revert InvalidRiskScore();
        if (status > 1) revert InvalidStatus();
        if (records[recordHash].recordedAt != 0) revert RecordAlreadyAnchored();

        uint64 recordedAt = uint64(block.timestamp);
        records[recordHash] = AuditRecord({
            recordHash: recordHash,
            transactionIdHash: transactionIdHash,
            submittedBy: msg.sender,
            riskScore: riskScore,
            status: status,
            recordedAt: recordedAt
        });
        recordHashes.push(recordHash);

        emit PaymentAudited(
            recordHash,
            transactionIdHash,
            msg.sender,
            riskScore,
            status,
            recordedAt
        );
        return recordHash;
    }

    function verifyPayment(bytes32 recordHash)
        external
        view
        returns (
            bytes32 transactionIdHash,
            address submittedBy,
            uint8 riskScore,
            uint8 status,
            uint64 recordedAt,
            bool exists
        )
    {
        AuditRecord storage record = records[recordHash];
        if (record.recordedAt == 0) {
            return (bytes32(0), address(0), 0, 0, 0, false);
        }
        return (
            record.transactionIdHash,
            record.submittedBy,
            record.riskScore,
            record.status,
            record.recordedAt,
            true
        );
    }

    function getRecordCount() external view returns (uint256) {
        return recordHashes.length;
    }

    function getRecordHash(uint256 index) external view returns (bytes32) {
        if (index >= recordHashes.length) revert RecordNotFound();
        return recordHashes[index];
    }
}
