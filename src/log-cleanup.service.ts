import { Injectable, Logger, Inject, Optional } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Db, Collection } from 'mongodb';
import { MONGO_CLIENT } from './operation-log.service';
import { OperationLog } from './interfaces';

@Injectable()
export class LogCleanupService {
  private readonly logger = new Logger(LogCleanupService.name);
  private collection: Collection<OperationLog>;
  private retentionDays: number;

    private config: any = {};

  constructor(
    @Inject(MONGO_CLIENT) private readonly mongoClient: any,
    @Inject('OPERATION_LOGS_CONFIG') @Optional() config?: any,
    
  ) {
    this.config = config || {};
    this.retentionDays = this.config.retentionDays || 30;
    this.initializeCollection();
  }

  private async initializeCollection() {
    try {
      const dbName =  this.config.dbName || 'operation_logs';
      const db: Db = this.mongoClient.db(dbName);
      this.collection = db.collection<OperationLog>('operation_logs');
      this.logger.log(`Log cleanup service initialized with ${this.retentionDays} day retention`);
    } catch (error) {
      this.logger.error('Error initializing collection for cleanup service:', error);
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT) // Run every day at midnight
  async cleanupOldLogs(): Promise<void> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - this.retentionDays);

      const result = await this.collection.deleteMany({
        timestamp: { $lt: cutoffDate }
      });

      this.logger.log(`Cleaned up ${result.deletedCount} logs older than ${this.retentionDays} days`);
    } catch (error) {
      this.logger.error('Error cleaning up old logs:', error);
    }
  }

  async cleanupLogsOlderThan(days: number): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      const result = await this.collection.deleteMany({
        timestamp: { $lt: cutoffDate }
      });

      this.logger.log(`Manually cleaned up ${result.deletedCount} logs older than ${days} days`);
      return result.deletedCount;
    } catch (error) {
      this.logger.error(`Error cleaning up logs older than ${days} days:`, error);
      throw error;
    }
  }

  async getLogCount(): Promise<number> {
    try {
      return await this.collection.countDocuments();
    } catch (error) {
      this.logger.error('Error getting log count:', error);
      throw error;
    }
  }

  async getLogCountOlderThan(days: number): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      return await this.collection.countDocuments({
        timestamp: { $lt: cutoffDate }
      });
    } catch (error) {
      this.logger.error(`Error getting count of logs older than ${days} days:`, error);
      throw error;
    }
  }
}