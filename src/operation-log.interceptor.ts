import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Inject, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';
import { OperationLogService } from './operation-log.service';

@Injectable()
export class GlobalOperationLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(GlobalOperationLogInterceptor.name);

  constructor(
    private operationLogService: OperationLogService,
    private reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request: Request & { user?: any } = context.switchToHttp().getRequest();
    const response: Response = context.switchToHttp().getResponse();
    const start = Date.now();

    // Get the user ID if available (from JWT or other auth)
    const userId = request.user?.sub || request.user?.id || null;

    // Get operation type from custom decorator or route
    const operationType = this.getOperationType(context);
    
    const endpoint = request.url;
    const method = request.method;
    const userAgent = request.get('User-Agent');
    const ip = this.getClientIP(request);

    // Log the operation before the request is processed
    this.operationLogService.logOperation({
      userId,
      operationType,
      endpoint,
      method,
      params: this.sanitizeData(request.params),
      body: this.sanitizeData(request.body),
      headers: {
        authorization: request.headers.authorization ? '***' : undefined,
        userAgent,
      },
      ip,
      userAgent,
    }).catch(error => {
      this.logger.error('Error logging operation start:', error);
    });

    return next.handle().pipe(
      tap({
        next: (data) => {
          // Calculate response time
          const duration = Date.now() - start;
          
          // Update the log with response data
          this.operationLogService.logOperation({
            userId,
            operationType,
            endpoint,
            method,
            params: this.sanitizeData(request.params),
            body: this.sanitizeData(request.body),
            headers: {
              authorization: request.headers.authorization ? '***' : undefined,
              userAgent,
            },
            response: this.sanitizeData(data),
            statusCode: response.statusCode,
            ip,
            userAgent,
            duration,
          }).catch(error => {
            this.logger.error('Error logging operation end:', error);
          });
        },
        error: (error) => {
          // Log the error
          const duration = Date.now() - start;
          
          this.operationLogService.logOperation({
            userId,
            operationType,
            endpoint,
            method,
            params: this.sanitizeData(request.params),
            body: this.sanitizeData(request.body),
            headers: {
              authorization: request.headers.authorization ? '***' : undefined,
              userAgent,
            },
            statusCode: response.statusCode,
            ip,
            userAgent,
            duration,
            error: error.message || 'Unknown error',
          }).catch(error => {
            this.logger.error('Error logging operation error:', error);
          });
        }
      })
    );
  }

  private getOperationType(context: ExecutionContext): string {
    // First check if there's a custom operation type decorator
    const operationType = this.reflector.get<string>('operationType', context.getHandler());
    
    if (operationType) {
      return operationType;
    }
    
    // Otherwise, generate from controller and method names
    const handler = context.getHandler();
    const controller = context.getClass();
    
    return `${controller.name}.${handler.name}`;
  }

  private getClientIP(request: Request): string {
    // Try different headers to get the real client IP
    return (
      request.headers['x-forwarded-for'] as string ||
      request.headers['x-real-ip'] as string ||
      request.headers['x-client-ip'] as string ||
      request.connection.remoteAddress ||
      request.socket.remoteAddress ||
      (request.connection as any).remoteAddress
    );
  }

  private sanitizeData(data: any): any {
    if (!data || typeof data !== 'object') {
      return data;
    }

    // Create a copy to avoid modifying original data
    const sanitized = { ...data };

    // Remove sensitive fields
    if (sanitized.password) delete sanitized.password;
    if (sanitized.confirmPassword) delete sanitized.confirmPassword;
    if (sanitized.oldPassword) delete sanitized.oldPassword;
    if (sanitized.newPassword) delete sanitized.newPassword;
    if (sanitized.token) delete sanitized.token;
    if (sanitized.refreshToken) delete sanitized.refreshToken;
    if (sanitized.accessToken) delete sanitized.accessToken;
    
    return sanitized;
  }
}