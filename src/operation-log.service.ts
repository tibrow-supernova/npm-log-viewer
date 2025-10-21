import { Injectable, Inject, Logger, Optional } from '@nestjs/common';
import { Db, Collection, ObjectId, Filter } from 'mongodb';
import { OperationLog, OperationLogQuery } from './interfaces';
export type { OperationLogQuery }; // Export the type from this module

export const MONGO_CLIENT = 'MONGO_CLIENT';

@Injectable()
export class OperationLogService {
  private readonly logger = new Logger(OperationLogService.name);
  private collection: Collection<OperationLog>;

  private config: any = {};

  constructor(@Inject(MONGO_CLIENT) private readonly mongoClient: any,  @Inject('OPERATION_LOGS_CONFIG') @Optional() config?: any,) {
    this.initializeCollection();
    this.config = config || {};
  }

  private async initializeCollection() {
    try {

      const dbName =  this.config.dbName ?? 'operation_logs';

      const db: Db = this.mongoClient.db(dbName);
      this.collection = db.collection<OperationLog>('operation_logs');

      console.log(" Mongo Connected to: ", dbName)
      
      // Create indexes for faster queries
      await this.collection.createIndex({ timestamp: -1 }); // Most recent logs first
      await this.collection.createIndex({ userId: 1 });
      await this.collection.createIndex({ operationType: 1 });
      await this.collection.createIndex({ endpoint: 1 });
      await this.collection.createIndex({ method: 1 });
      await this.collection.createIndex({ statusCode: 1 });
      await this.collection.createIndex({ 
        timestamp: 1,
        userId: 1,
        operationType: 1
      }); // Compound index for common queries
      
      this.logger.log('Operation log collection initialized with indexes');
    } catch (error) {
      this.logger.error('Error initializing operation log collection:', error);
    }
  }

  async logOperation(logData: Partial<OperationLog>): Promise<ObjectId> {
    try {
      const operationLog: OperationLog = {
        ...logData,
        timestamp: new Date(),
      } as OperationLog;

      const result = await this.collection.insertOne(operationLog);
      return result.insertedId;
    } catch (error) {
      this.logger.error('Error logging operation:', error);
      throw error;
    }
  }

  async getLogs(query: OperationLogQuery): Promise<OperationLog[]> {
    try {
      const filter: Filter<OperationLog> = {};
      
      if (query.userId) filter.userId = query.userId;
      if (query.operationType) filter.operationType = query.operationType;
      if (query.endpoint) filter.endpoint = query.endpoint;
      if (query.method) filter.method = query.method;
      if (query.statusCode) filter.statusCode = query.statusCode;
      
      // Date range filter
      if (query.startDate || query.endDate) {
        filter.timestamp = {};
        if (query.startDate) filter.timestamp.$gte = query.startDate;
        if (query.endDate) filter.timestamp.$lte = query.endDate;
      }
      
      const skip = query.skip || 0;
      const limit = query.limit || 50;
      
      const logs = await this.collection
        .find(filter)
        .sort({ timestamp: -1 }) // Most recent first
        .skip(skip)
        .limit(limit)
        .toArray();
        
      return logs;
    } catch (error) {
      this.logger.error('Error retrieving operation logs:', error);
      throw error;
    }
  }

  async getLogsCount(query: OperationLogQuery): Promise<number> {
    try {
      const filter: Filter<OperationLog> = {};
      
      if (query.userId) filter.userId = query.userId;
      if (query.operationType) filter.operationType = query.operationType;
      if (query.endpoint) filter.endpoint = query.endpoint;
      if (query.method) filter.method = query.method;
      if (query.statusCode) filter.statusCode = query.statusCode;
      
      // Date range filter
      if (query.startDate || query.endDate) {
        filter.timestamp = {};
        if (query.startDate) filter.timestamp.$gte = query.startDate;
        if (query.endDate) filter.timestamp.$lte = query.endDate;
      }
      
      const count = await this.collection.countDocuments(filter);
      return count;
    } catch (error) {
      this.logger.error('Error counting operation logs:', error);
      throw error;
    }
  }

  async getDailyStats(startDate: Date, endDate: Date): Promise<any[]> {
    try {
      const pipeline = [
        {
          $match: {
            timestamp: {
              $gte: startDate,
              $lte: endDate
            }
          }
        },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
              operationType: "$operationType"
            },
            count: { $sum: 1 },
            avgDuration: { $avg: "$duration" },
            errorCount: {
              $sum: {
                $cond: [{ $ifNull: ["$error", false] }, 1, 0]
              }
            }
          }
        },
        {
          $project: {
            _id: 0,
            date: "$_id.date",
            operationType: "$_id.operationType",
            count: 1,
            avgDuration: 1,
            errorCount: 1
          }
        },
        {
          $sort: {
            date: -1,
            operationType: 1
          }
        }
      ];

      const result = await this.collection.aggregate(pipeline).toArray();
      return result;
    } catch (error) {
      this.logger.error('Error getting daily stats:', error);
      throw error;
    }
  }

  async getLogsAndCount(query: OperationLogQuery): Promise<PaginatedLogsResult> {
    try {
      const filter: Filter<OperationLog> = {};
      
      if (query.userId) filter.userId = query.userId;
      if (query.operationType) filter.operationType = query.operationType;
      if (query.endpoint) filter.endpoint = query.endpoint;
      if (query.method) filter.method = query.method;
      if (query.statusCode) filter.statusCode = query.statusCode;
      
      if (query.startDate || query.endDate) {
        filter.timestamp = {};
        if (query.startDate) filter.timestamp.$gte = new Date(query.startDate);
        if (query.endDate) filter.timestamp.$lte = new Date(query.endDate);
      }
      
      const skip = query.skip || 0;
      const limit = query.limit || 50;
      
      // Run find and count queries in parallel for better performance
      const [logs, total] = await Promise.all([
        this.collection
          .find(filter)
          .sort({ timestamp: -1 })
          .skip(skip)
          .limit(limit)
          .toArray(),
        this.collection.countDocuments(filter),
      ]);
      
      return { logs, total };
    } catch (error) {
      this.logger.error('Error retrieving paginated operation logs:', error);
      throw error;
    }
  }
  
}

export interface PaginatedLogsResult {
  logs: OperationLog[];
  total: number;
}
