// FILE: ./log-viewer.controller.ts

import {
  Controller,
  Get,
  Res,
  Query,
  HttpStatus,
  HttpCode,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiExcludeEndpoint, ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { OperationLogService } from './operation-log.service';
import { OperationLog, OperationLogQuery } from './interfaces';

@ApiTags('operation-logs-viewer')
@Controller('admin/logs/viewer')
export class LogViewerController {
  constructor(private operationLogService: OperationLogService) {}

  @Get()
  @ApiExcludeEndpoint()
  @HttpCode(HttpStatus.OK)
  async showLogsPage(
    @Res() res: Response,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('userId') userId?: string,
    @Query('operationType') operationType?: string,
    @Query('method') method?: string,
    @Query('statusCode', new ParseIntPipe({ optional: true })) statusCode?: number,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit?: number,
    @Query('skip', new DefaultValuePipe(0), ParseIntPipe) skip?: number,
  ) {
    try {
      const query: OperationLogQuery = {
        userId,
        operationType,
        method,
        statusCode,
        limit,
        skip,
        // Conditionally add date objects only if the strings exist
        ...(startDate && { startDate: new Date(startDate) }),
        ...(endDate && { endDate: new Date(endDate) }),
      };

      // Call the new service method that gets both logs and total count
      const { logs, total } = await this.operationLogService.getLogsAndCount(query);

      // Pass the full query object to the view generator
      const html = this.generateModernHtmlPage(logs, total, query);
      res.send(html);
    } catch (error) {
      console.error("Failed to retrieve logs:", error);
      res.status(HttpStatus.INTERNAL_SERVER_ERROR).send('Error retrieving logs');
    }
  }

  private generateModernHtmlPage(logs: OperationLog[], total: number, query: OperationLogQuery): string {
    const { limit, skip, ...filters } = query;

    // --- START PAGINATION LOGIC ---
    const currentPage = Math.floor(skip / limit) + 1;
    const totalPages = total > 0 ? Math.ceil(total / limit) : 1;

    // Helper to build URL query strings while preserving existing filters
    const generateQueryString = (paramsToOverride: Partial<OperationLogQuery>): string => {
        const allParams = { ...filters, limit, ...paramsToOverride };
        // Convert date objects back to ISO strings for the URL
        if (allParams.startDate instanceof Date) {
            allParams.startDate = allParams.startDate.toISOString().split('T')[0] as any;
        }
        if (allParams.endDate instanceof Date) {
            allParams.endDate = allParams.endDate.toISOString().split('T')[0] as any;
        }
        
        const searchParams = new URLSearchParams();
        // Iterate over a clean object to build the query string
        for (const key in allParams) {
            const value = allParams[key];
            if (value !== undefined && value !== null && value !== '') {
                searchParams.append(key, String(value));
            }
        }
        return `?${searchParams.toString()}`;
    };

    let paginationHtml = '';
    if (totalPages > 1) {
        const prevSkip = skip - limit;
        const nextSkip = skip + limit;

        const prevHref = generateQueryString({ skip: prevSkip });
        const nextHref = generateQueryString({ skip: nextSkip });
        
        paginationHtml = `
            <div class="pagination">
                <a href="${prevHref}" class="button btn-secondary ${currentPage === 1 ? 'disabled' : ''}">Previous</a>
                <span class="page-info">Page ${currentPage} of ${totalPages}</span>
                <a href="${nextHref}" class="button btn-secondary ${currentPage >= totalPages ? 'disabled' : ''}">Next</a>
            </div>
        `;
    }
    // --- END PAGINATION LOGIC ---

    const styles = `
      :root {
        --primary-color: #007bff; --secondary-color: #6c757d; --success-color: #28a745;
        --danger-color: #dc3545; --warning-color: #ffc107; --light-gray: #f8f9fa;
        --dark-gray: #343a40; --border-color: #dee2e6; --border-radius: 0.3rem;
        --box-shadow: 0 0.125rem 0.25rem rgba(0, 0, 0, 0.075);
      }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        margin: 0; padding: 1.5rem; background-color: var(--light-gray); color: var(--dark-gray);
        line-height: 1.5;
      }
      .container { max-width: 1600px; margin: 0 auto; }
      h1 { text-align: center; margin-bottom: 2rem; color: var(--dark-gray); }
      
      form { 
        margin-bottom: 2rem; padding: 1.5rem; background-color: #fff; 
        border-radius: var(--border-radius); box-shadow: var(--box-shadow); 
      }
      .filter-grid { 
        display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); 
        gap: 1rem; align-items: flex-end; 
      }
      .filter-group { display: flex; flex-direction: column; }
      label { margin-bottom: 0.5rem; font-weight: 500; font-size: 0.9em; }
      input[type="text"], input[type="date"], input[type="number"] { 
        padding: 0.6rem; border: 1px solid var(--border-color); 
        border-radius: var(--border-radius); font-size: 1em; transition: border-color 0.2s;
      }
      input:focus { border-color: var(--primary-color); outline: none; }
      .form-actions { display: flex; gap: 0.5rem; margin-top: 1rem; }
      button, .button { 
        padding: 0.6rem 1.2rem; border: none; border-radius: var(--border-radius); 
        cursor: pointer; text-decoration: none; color: #fff; font-size: 1em; font-weight: 500;
        transition: opacity 0.2s; display: inline-block; text-align: center;
      }
      button:hover, .button:hover { opacity: 0.85; }
      .btn-primary { background-color: var(--primary-color); }
      .btn-secondary { background-color: var(--secondary-color); }

      .stats { 
        display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); 
        gap: 1.5rem; margin-bottom: 2rem; 
      }
      .stat-card { 
        padding: 1.5rem; background-color: #fff; border-radius: var(--border-radius); 
        text-align: center; box-shadow: var(--box-shadow);
      }
      .stat-value { font-size: 2.25em; font-weight: 700; }
      .stat-label { color: #6c757d; font-size: 0.9em; text-transform: uppercase; }

      .table-wrapper { 
        overflow-x: auto; background-color: #fff; border-radius: var(--border-radius); 
        box-shadow: var(--box-shadow); 
      }
      table { width: 100%; border-collapse: collapse; }
      th, td { padding: 1rem; text-align: left; border-bottom: 1px solid var(--border-color); white-space: nowrap; }
      th { background-color: var(--light-gray); font-weight: 600; }
      tbody tr:last-child td { border-bottom: none; }
      tbody tr:hover { background-color: #f1f3f5; }
      
      .status-code { font-weight: bold; }
      .status-success { color: var(--success-color); }
      .status-error { color: var(--danger-color); }
      .status-redirect { color: var(--warning-color); }
      .error-message { color: var(--danger-color); font-family: monospace; }
      
      .no-results { 
        text-align: center; color: #6c757d; margin-top: 1.5rem; padding: 2rem; 
        background-color: #fff; border-radius: var(--border-radius); 
      }
      
      details { cursor: pointer; }
      summary { font-weight: bold; margin-bottom: 0.5rem; }
      pre { margin: 0; }

      .pagination { 
        display: flex; 
        justify-content: center; 
        align-items: center; 
        gap: 1rem; 
        margin: 2rem 0; 
      }
      .pagination .page-info { 
        font-weight: 500; 
        color: var(--secondary-color);
      }
      .pagination .disabled {
        pointer-events: none;
        opacity: 0.5;
        cursor: not-allowed;
      }
    `;
    
    // Rebuild the filters object for the form input `value` attributes
    const formFilters = {
        ...filters,
        limit,
        skip,
        startDate: filters.startDate instanceof Date ? filters.startDate.toISOString().split('T')[0] : '',
        endDate: filters.endDate instanceof Date ? filters.endDate.toISOString().split('T')[0] : '',
    };

    const filterForm = `
      <form method="GET">
        <h3>Filter Logs</h3>
        <div class="filter-grid">
          <div class="filter-group"><label for="startDate">Start Date</label><input type="date" id="startDate" name="startDate" value="${formFilters.startDate || ''}" /></div>
          <div class="filter-group"><label for="endDate">End Date</label><input type="date" id="endDate" name="endDate" value="${formFilters.endDate || ''}" /></div>
          <div class="filter-group"><label for="userId">User ID</label><input type="text" id="userId" name="userId" placeholder="User ID" value="${formFilters.userId || ''}" /></div>
          <div class="filter-group"><label for="operationType">Operation Type</label><input type="text" id="operationType" name="operationType" placeholder="e.g., UserController.create" value="${formFilters.operationType || ''}" /></div>
          <div class="filter-group"><label for="method">HTTP Method</label><input type="text" id="method" name="method" placeholder="GET, POST, etc." value="${formFilters.method || ''}" /></div>
          <div class="filter-group"><label for="statusCode">Status Code</label><input type="number" id="statusCode" name="statusCode" placeholder="200, 404, etc." value="${formFilters.statusCode || ''}" /></div>
          <div class="filter-group"><label for="limit">Limit</label><input type="number" id="limit" name="limit" placeholder="50" value="${limit || 50}" /></div>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn-primary">Filter</button>
          <a href="${process.env.OPERATION_LOGS_VIEWER_PATH || '/admin/logs/viewer'}" class="button btn-secondary">Reset</a>
        </div>
      </form>
    `;

    const stats = (() => {
      if (total === 0) return '';

      const successfulLogs = logs.filter(log => log.statusCode && log.statusCode >= 200 && log.statusCode < 300).length;
      const errorLogs = logs.filter(log => log.statusCode && log.statusCode >= 400).length;
      const logsWithDuration = logs.filter(log => typeof log.duration === 'number' && log.duration > 0);
      const avgDuration = logsWithDuration.length > 0
        ? `${Math.round(logsWithDuration.reduce((sum, log) => sum + log.duration, 0) / logsWithDuration.length)}ms`
        : 'N/A';

      const statItems = [
        { label: 'Total Logs Found', value: total, color: 'var(--primary-color)' },
        { label: 'Successful on Page', value: successfulLogs, color: 'var(--success-color)' },
        { label: 'Errors on Page', value: errorLogs, color: 'var(--danger-color)' },
        { label: 'Avg Duration on Page', value: avgDuration, color: '#6f42c1' },
      ];

      return `
        <div class="stats">
          ${statItems.map(item => `
            <div class="stat-card">
              <div class="stat-value" style="color: ${item.color};">${item.value}</div>
              <div class="stat-label">${item.label}</div>
            </div>
          `).join('')}
        </div>
      `;
    })();

    const tableRows = logs.map(log => {
      let statusClass = '';
      if (log.statusCode) {
        if (log.statusCode >= 400) statusClass = 'status-error';
        else if (log.statusCode >= 300) statusClass = 'status-redirect';
        else if (log.statusCode >= 200) statusClass = 'status-success';
      }

      const responseContent = log.response ? 
        `<details><summary>View Details</summary><pre style="background-color: #f8f9fa; padding: 10px; border-radius: 4px; max-height: 150px; overflow-y: auto; font-size: 0.9em; white-space: pre-wrap;">${JSON.stringify(log.response, null, 2)}</pre></details>` : 
        'N/A';

      return `
        <tr>
          <td>${log.timestamp ? new Date(log.timestamp).toLocaleString() : 'N/A'}</td>
          <td>${log.userId || 'N/A'}</td>
          <td><strong>${log.operationType || 'N/A'}</strong></td>
          <td>${log.method || 'N/A'}</td>
          <td>${log.endpoint || 'N/A'}</td>
          <td><span class="status-code ${statusClass}">${log.statusCode || 'N/A'}</span></td>
          <td>${typeof log.duration === 'number' ? log.duration + 'ms' : 'N/A'}</td>
          <td>${log.ip || 'N/A'}</td>
          <td>${log.error ? `<span class="error-message">${log.error}</span>` : 'None'}</td>
          <td>${responseContent}</td>
        </tr>
      `;
    }).join('');

    const logTable = `
      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Timestamp</th><th>User ID</th><th>Operation</th><th>Method</th>
              <th>Endpoint</th><th>Status</th><th>Duration</th><th>IP</th>
              <th>Error</th><th>Response</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>
      ${total === 0 ? '<p class="no-results">No logs found with the current filters</p>' : ''}`;

    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Operation Logs Viewer</title>
        <style>${styles}</style>
      </head>
      <body>
        <div class="container">
          <h1>Operation Logs Viewer</h1>
          ${filterForm}
          ${stats}
          ${paginationHtml}
          ${logTable}
          ${paginationHtml}
        </div>
      </body>
      </html>
    `;
  }
}