#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/5f29dfd3bc4d7671e6f994e58fbe0dd33700b5cc68c25427c74e5827031c0146/contract';
import startContract from '../../snapshots/5f29dfd3bc4d7671e6f994e58fbe0dd33700b5cc68c25427c74e5827031c0146/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ef9bacf94461407153496d324415b46e121204657069d535e0e1ffa10d6f133c/contract';
import endContract from '../../snapshots/ef9bacf94461407153496d324415b46e121204657069d535e0e1ffa10d6f133c/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'KycStatus',
        members: [
          'NOT_STARTED',
          'IN_PROGRESS',
          'PENDING_REVIEW',
          'ACTION_REQUIRED',
          'APPROVED',
          'REJECTED',
          'REVERIFICATION_REQUIRED',
        ],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'LivenessStatus',
        members: ['NOT_STARTED', 'PENDING_REVIEW', 'PASSED', 'FAILED'],
      }),
      this.createTable({
        schema: 'public',
        table: 'KycRecord',
        columns: [
          col('country', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('livenessStatus', '"LivenessStatus"', {
            notNull: true,
            default: lit('NOT_STARTED'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'LivenessStatus' } },
          }),
          col('maskedIdentifier', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('method', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('nextStep', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('provider', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('providerReference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('rejectionReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', '"KycStatus"', {
            notNull: true,
            default: lit('NOT_STARTED'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'KycStatus' } },
          }),
          col('updatedAt', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('verifiedAt', 'timestamp(3)', {
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Notification',
        columns: [
          col('body', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('isRead', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'NotificationPreference',
        columns: [
          col('emailSalaryReceived', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('emailSplitSummary', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('inAppUpdates', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('updatedAt', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'KycRecord',
        index: 'KycRecord_providerReference_key',
        columns: ['providerReference'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'KycRecord',
        index: 'KycRecord_userId_key',
        columns: ['userId'],
        extras: { unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Notification',
        index: 'Notification_userId_createdAt_idx',
        columns: ['userId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'NotificationPreference',
        index: 'NotificationPreference_userId_key',
        columns: ['userId'],
        extras: { unique: true },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'KycRecord',
        foreignKey: {
          name: 'KycRecord_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Notification',
        foreignKey: {
          name: 'Notification_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'NotificationPreference',
        foreignKey: {
          name: 'NotificationPreference_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
