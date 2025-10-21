import { DynamicModule, Global, Module, Provider } from '@nestjs/common';
import { OperationLogService } from './operation-log.service';
import { LogViewerController } from './log-viewer.controller';
import { GlobalOperationLogInterceptor } from './operation-log.interceptor';
import { LogCleanupService } from './log-cleanup.service';

export interface OperationLogsViewerModuleOptions {
  dbName?: string;
  retentionDays?: number;
}

@Global()  
export class OperationLogsViewerModule {
  static forRoot(mongoClientProvider: Provider, options?: OperationLogsViewerModuleOptions): DynamicModule {
    return {
      module: OperationLogsViewerModule,
      controllers: [LogViewerController],
      providers: [
        mongoClientProvider, 
        OperationLogService,
        LogCleanupService,
        GlobalOperationLogInterceptor,
       {
          provide: 'OPERATION_LOGS_CONFIG',
          useValue: {
            dbName: options?.dbName?? 'operation_logs',
            retentionDays: options?.retentionDays ?? 
                          (process.env.OPERATION_LOGS_RETENTION_DAYS ?? 30),
            
          },
        }
      ],
      exports: [
        OperationLogService,
        GlobalOperationLogInterceptor,
      ],
    };
  }
}