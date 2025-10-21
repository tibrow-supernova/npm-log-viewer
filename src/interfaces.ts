export interface OperationLog {
  _id?: any;
  userId?: string;
  operationType: string;
  endpoint: string;
  method: string;
  params?: any;
  body?: any;
  headers?: any;
  response?: any;
  statusCode?: number;
  timestamp: Date;
  userAgent?: string;
  ip?: string;
  duration?: number;
  error?: string;
}

export interface OperationLogQuery {
  userId?: string;
  operationType?: string;
  endpoint?: string;
  method?: string;
  startDate?: Date;
  endDate?: Date;
  statusCode?: number;
  limit?: number;
  skip?: number;
}