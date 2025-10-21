# Operation Logs Viewer

A NestJS module for viewing operation logs with MongoDB storage and automatic cleanup. Provides a web-based interface for administrators to monitor API operations, filter logs by various criteria, and view request/response details.

## Features

- **Web-based Log Viewer**: Clean, responsive interface for viewing operation logs
- **Filtering Capabilities**: Filter by date range, user ID, operation type, HTTP method, and status code
- **Detailed Information**: View request/response data, timestamps, IP addresses, and response times
- **Statistics Dashboard**: Shows successful operations, errors, and average response times
- **MongoDB Integration**: Stores logs in MongoDB with proper indexing for performance
- **Flexible Configuration**: Pass configuration directly or use environment variables

## Installation

```bash
npm install @tibrow/operation-logs-viewer
```

## Setup

### 1. Import the Module and Configure MongoDB

The module provides a `forRoot()` method for easy configuration. Use this approach in your main application module:

```typescript
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { MongoClient } from 'mongodb';
import { 
  OperationLogsViewerModule, 
  GlobalOperationLogInterceptor,
  MONGO_CLIENT 
} from '@tibrow/operation-logs-viewer';

@Module({
  imports: [
    OperationLogsViewerModule.forRoot(
      {
        provide: MONGO_CLIENT,
        useFactory: async () => {
          const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost:27017');
          await client.connect();
          console.log('Connected to MongoDB for operation logs');
          return client;
        },
      }
    ),
  ],
  controllers: [/* your controllers */],
  providers: [
    // Register the global interceptor to automatically log all operations
    {
      provide: APP_INTERCEPTOR,
      useClass: GlobalOperationLogInterceptor,
    }
    // Add your other providers
  ],
})
export class AppModule {}
```


### `URL path for the logs viewer interface:` ------ **[/admin/logs/viewer](#localhost:3000/admin/logs/viewer)**
### Alternative: Environment-Based Configuration

If you prefer to use environment variables, you can omit the configuration object:

```typescript
@Module({
  imports: [
    OperationLogsViewerModule.forRoot({
      provide: MONGO_CLIENT,
      useFactory: async () => {
        const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost:27017');
        await client.connect();
        return client;
      },
    }),
  ],
  // ...
})
export class AppModule {}
```

Environment variables take precedence when both configuration methods are used.

## Automatic Log Cleanup (Retention)

The package includes automatic log cleanup functionality that runs daily to remove old logs:

- **Default retention**: 30 days
- **Cleanup schedule**: Runs automatically every day at midnight
- **Configuration**: Passed through `forRoot()` options or environment variables

### Manual Cleanup

You can also inject and use the `LogCleanupService` to manually trigger cleanup operations:

```typescript
import { LogCleanupService } from '@tibrow/operation-logs-viewer';

@Injectable()
export class MyService {
  constructor(private logCleanupService: LogCleanupService) {}

  async customCleanup() {
    // Manually clean up logs older than 7 days
    const deletedCount = await this.logCleanupService.cleanupLogsOlderThan(7);
    console.log(`Deleted ${deletedCount} old logs`);
  }
}
```


## API Endpoints

The module provides a web interface at the configured path (default: `/admin/logs/viewer`) for viewing operation logs.

## Data Model

The module stores logs with the following structure:

```typescript
interface OperationLog {
  _id?: ObjectId;           // MongoDB document ID
  userId?: string;          // User ID (if authenticated)
  operationType: string;    // Operation type (e.g., UserController.create)
  endpoint: string;         // API endpoint (e.g., /api/users)
  method: string;           // HTTP method (GET, POST, etc.)
  params?: any;             // Request parameters
  body?: any;               // Request body
  headers?: any;            // Request headers (sanitized)
  response?: any;           // Response body
  statusCode?: number;      // HTTP status code
  timestamp: Date;          // When the operation occurred
  userAgent?: string;       // User agent string
  ip?: string;              // Client IP address
  duration?: number;        // Response time in milliseconds
  error?: string;           // Error message if operation failed
}
```

## Integration with Request Logging

The package includes a pre-built global interceptor that automatically logs all requests:

```typescript
// In your app module
{
  provide: APP_INTERCEPTOR,
  useClass: GlobalOperationLogInterceptor,
}
```

This will automatically log all requests to your application without any additional setup. The interceptor includes:

- Automatic capturing of request/response data
- Calculation of response times
- Sanitization of sensitive data (passwords, tokens, etc.)
- Error logging for failed requests
- User identification when authentication is present
- IP address and user agent tracking

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License. See the [LICENSE](LICENSE) file for details.

## Support

If you encounter any issues or have questions, please file an issue on the [GitHub repository](https://github.com/yourusername/operation-logs-viewer).