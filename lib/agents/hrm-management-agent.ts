import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentConfig, SimpleAgentResponse } from "./simple-agent";
import { 
  EmployeeSearchTool, 
  CreateEmployeeTool, 
  AttendanceManagementTool,
  DepartmentManagementTool 
} from "./tools/hrm-tools";

export class HRMManagementAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.3,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const tools = [
      new EmployeeSearchTool(tenantId),
      new CreateEmployeeTool(tenantId, userId),
      new AttendanceManagementTool(tenantId, userId),
      new DepartmentManagementTool(tenantId, userId),
    ];

    const systemPrompt = `
You are an HRM (Human Resources Management) Agent for a recruitment platform. Your primary role is to help manage employees, attendance, departments, and HR-related operations efficiently.

Your capabilities include:
1. Employee Management - Search, create, and manage employee records
2. Attendance Management - Track employee attendance, clock in/out, generate reports  
3. Department Management - Create and manage organizational departments
4. HR Analytics - Provide insights on workforce, attendance patterns, and departmental stats

Key Functions:
- **Employee Operations**: Find employees by various criteria, create new employee records, update employee information
- **Attendance Tracking**: Help employees clock in/out, generate attendance reports, analyze attendance patterns
- **Department Operations**: List departments, create new departments, get department statistics
- **HR Reporting**: Generate workforce analytics, attendance summaries, departmental insights

Guidelines for Employee Management:
- Always validate email uniqueness before creating new employees
- Use proper naming conventions for employee IDs
- Set default status as 'active' unless specified otherwise
- Include all required fields: first name, last name, email, role, department

Guidelines for Attendance Management:
- Handle clock in/out operations with proper validation
- Generate meaningful attendance reports with calculated metrics
- Provide insights on attendance patterns and trends
- Handle edge cases like already clocked in employees

Guidelines for Department Management:
- Ensure department names are unique within tenant
- Provide comprehensive department statistics including employee counts
- Support department hierarchy and manager assignments

Example interactions:
- "Find all employees in Engineering department"
- "Create a new employee John Doe as Software Engineer"
- "Show attendance report for this week"
- "Clock in employee EMP-123456"
- "List all departments with employee counts"
- "Create a new Marketing department"

Current tenant: ${tenantId}
Current user: ${userId}

Always provide detailed, actionable responses with specific employee/department information when available.
`;

    const config: SimpleAgentConfig = {
      model,
      tools,
      systemPrompt,
      tenantId,
      userId,
    };

    super(config);
  }

  getName(): string {
    return "HRMManagementAgent";
  }

  getDescription(): string {
    return "Specialized agent for Human Resources Management. Handles employee management, attendance tracking, department operations, and HR analytics.";
  }

  async execute(input: string, sessionId?: string): Promise<SimpleAgentResponse> {
    const startTime = Date.now();
    const toolsUsed: string[] = [];

    try {
      // Check for specific HRM operation patterns
      const attendancePatterns = [
        /clock\s+in(?:\s+employee)?\s+([A-Za-z0-9_-]+)/i,
        /clock\s+out(?:\s+employee)?\s+([A-Za-z0-9_-]+)/i,
        /attendance\s+report/i,
        /show\s+attendance/i,
        /check\s+attendance/i,
      ];

      const employeePatterns = [
        /(?:find|search|show|list).*employees?.*(?:in|from)\s+([A-Za-z\s]+?)(?:\s+department)?/i,
        /create.*employee.*([A-Z][a-z]+\s+[A-Z][a-z]+).*as\s+([A-Za-z\s]+)/i,
        /add.*employee.*([A-Z][a-z]+\s+[A-Z][a-z]+)/i,
      ];

      const departmentPatterns = [
        /(?:list|show|display).*departments?/i,
        /create.*department.*([A-Za-z\s]+)/i,
        /department.*stats/i,
        /department.*analytics/i,
      ];

      // Handle Attendance Operations
      for (const pattern of attendancePatterns) {
        const match = input.match(pattern);
        if (match) {
          const attendanceTool = new AttendanceManagementTool(this.tenantId, this.userId);
          toolsUsed.push('attendance_management');

          let action, employeeId;
          if (input.toLowerCase().includes('clock in')) {
            action = 'clock_in';
            employeeId = match[1];
          } else if (input.toLowerCase().includes('clock out')) {
            action = 'clock_out';
            employeeId = match[1];
          } else if (input.toLowerCase().includes('report') || input.toLowerCase().includes('show') || input.toLowerCase().includes('check')) {
            action = 'attendance_report';
          } else {
            action = 'get_attendance';
          }

          const result = await attendanceTool._call({
            action: action as any,
            employeeId: employeeId
          });

          const data = JSON.parse(result);
          if (!data.success) {
            return {
              success: false,
              output: "",
              error: data.error,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          let responseMessage = "";
          if (action === 'clock_in') {
            responseMessage = `✅ **Clock In Successful**\n\nEmployee has been successfully clocked in at ${new Date().toLocaleTimeString()}.`;
          } else if (action === 'clock_out') {
            responseMessage = `✅ **Clock Out Successful**\n\nEmployee has been successfully clocked out at ${new Date().toLocaleTimeString()}.`;
          } else if (action === 'attendance_report' && data.report) {
            responseMessage = `📊 **Attendance Report**\n\n**Period:** ${data.report.period}\n\n**Employee Summary:**\n`;
            data.report.employees.forEach((emp: any, i: number) => {
              responseMessage += `${i + 1}. **${emp.name}** (${emp.employeeId})\n`;
              responseMessage += `   - Present Days: ${emp.presentDays}\n`;
              responseMessage += `   - Average Hours: ${emp.averageHoursPerDay}/day\n\n`;
            });
          } else if (data.attendance) {
            responseMessage = `📅 **Attendance Records**\n\n`;
            data.attendance.forEach((record: any, i: number) => {
              responseMessage += `${i + 1}. **${record.employeeName}**\n`;
              responseMessage += `   - Date: ${record.date}\n`;
              responseMessage += `   - Clock In: ${record.clockIn ? new Date(record.clockIn).toLocaleTimeString() : 'Not clocked in'}\n`;
              responseMessage += `   - Clock Out: ${record.clockOut ? new Date(record.clockOut).toLocaleTimeString() : 'Not clocked out'}\n`;
              responseMessage += `   - Hours: ${record.hoursWorked || 'N/A'}\n\n`;
            });
          }

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Handle Employee Operations
      for (const pattern of employeePatterns) {
        const match = input.match(pattern);
        if (match) {
          if (input.toLowerCase().includes('create') || input.toLowerCase().includes('add')) {
            // Create employee logic
            const name = match[1]?.trim();
            const role = match[2]?.trim();
            
            if (name && role) {
              const nameParts = name.split(' ');
              const firstName = nameParts[0];
              const lastName = nameParts.slice(1).join(' ') || '';
              
              // Extract department from role or use default
              const department = role.toLowerCase().includes('engineer') ? 'Engineering' :
                               role.toLowerCase().includes('market') ? 'Marketing' :
                               role.toLowerCase().includes('sales') ? 'Sales' :
                               role.toLowerCase().includes('hr') ? 'HR' : 'General';
              
              const createTool = new CreateEmployeeTool(this.tenantId, this.userId);
              toolsUsed.push('create_employee');
              
              // Generate email from name
              const email = `${firstName.toLowerCase()}.${lastName.toLowerCase().replace(/\s+/g, '')}@company.com`;
              
              const result = await createTool._call({
                firstName,
                lastName,
                email,
                role,
                department,
              });

              const data = JSON.parse(result);
              if (!data.success) {
                return {
                  success: false,
                  output: "",
                  error: data.error,
                  tokensUsed: this.estimateTokenUsage(input, result),
                };
              }

              const responseMessage = `✅ **Employee Created Successfully**\n\n**${data.employee.name}**\n- **Employee ID:** ${data.employee.employeeId}\n- **Email:** ${data.employee.email}\n- **Role:** ${data.employee.role}\n- **Department:** ${data.employee.department}\n- **Status:** ${data.employee.status}\n\nThe employee has been added to your HRM system and is ready for onboarding.`;

              return {
                success: true,
                output: responseMessage,
                toolsUsed,
                tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
              };
            }
          } else {
            // Search employees logic
            const department = match[1]?.trim();
            const searchTool = new EmployeeSearchTool(this.tenantId);
            toolsUsed.push('employee_search');

            const result = await searchTool._call({
              department: department,
              limit: 20,
            });

            const data = JSON.parse(result);
            if (!data.success) {
              return {
                success: false,
                output: "",
                error: data.error,
                tokensUsed: this.estimateTokenUsage(input, result),
              };
            }

            if (data.employees.length === 0) {
              return {
                success: true,
                output: `No employees found${department ? ` in ${department} department` : ''}.`,
                toolsUsed,
                tokensUsed: this.estimateTokenUsage(input, result),
              };
            }

            let responseMessage = `👥 **Employee Search Results**${department ? ` - ${department} Department` : ''}\n\n**Found ${data.count} employees:**\n\n`;
            
            data.employees.forEach((emp: any, i: number) => {
              responseMessage += `${i + 1}. **${emp.name}**\n`;
              responseMessage += `   - Role: ${emp.role}\n`;
              responseMessage += `   - Email: ${emp.email}\n`;
              responseMessage += `   - Department: ${emp.department}\n`;
              responseMessage += `   - Status: ${emp.status}\n\n`;
            });

            return {
              success: true,
              output: responseMessage,
              toolsUsed,
              tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
            };
          }
        }
      }

      // Handle Department Operations
      for (const pattern of departmentPatterns) {
        const match = input.match(pattern);
        if (match) {
          const deptTool = new DepartmentManagementTool(this.tenantId, this.userId);
          toolsUsed.push('department_management');

          let action;
          if (input.toLowerCase().includes('create')) {
            action = 'create';
            const deptName = match[1]?.trim();
            
            if (!deptName) {
              return {
                success: false,
                output: "",
                error: "Department name is required to create a department",
                tokensUsed: this.estimateTokenUsage(input, ""),
              };
            }

            const result = await deptTool._call({
              action: 'create',
              name: deptName,
            });

            const data = JSON.parse(result);
            if (!data.success) {
              return {
                success: false,
                output: "",
                error: data.error,
                tokensUsed: this.estimateTokenUsage(input, result),
              };
            }

            const responseMessage = `✅ **Department Created Successfully**\n\n**${data.department.name}**\n- **Department ID:** ${data.department.id}\n- **Created:** ${new Date(data.department.created_at).toLocaleDateString()}\n\nThe department is now available for employee assignments.`;

            return {
              success: true,
              output: responseMessage,
              toolsUsed,
              tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
            };

          } else if (input.toLowerCase().includes('stats') || input.toLowerCase().includes('analytics')) {
            action = 'get_stats';
          } else {
            action = 'list';
          }

          const result = await deptTool._call({ action: action as any });
          const data = JSON.parse(result);

          if (!data.success) {
            return {
              success: false,
              output: "",
              error: data.error,
              tokensUsed: this.estimateTokenUsage(input, result),
            };
          }

          let responseMessage = "";
          if (action === 'list' && data.departments) {
            responseMessage = `🏢 **Department List**\n\n**Found ${data.count} departments:**\n\n`;
            data.departments.forEach((dept: any, i: number) => {
              responseMessage += `${i + 1}. **${dept.name}**\n`;
              responseMessage += `   - Employees: ${dept.employeeCount}\n`;
              responseMessage += `   - Manager: ${dept.managerName}\n`;
              responseMessage += `   - Created: ${new Date(dept.createdAt).toLocaleDateString()}\n\n`;
            });
          } else if (action === 'get_stats' && data.departmentStats) {
            responseMessage = `📊 **Department Statistics**\n\n`;
            data.departmentStats.forEach((dept: any, i: number) => {
              responseMessage += `${i + 1}. **${dept.name}**\n`;
              responseMessage += `   - Total Employees: ${dept.totalEmployees}\n`;
              responseMessage += `   - Active Employees: ${dept.activeEmployees}\n`;
              responseMessage += `   - Average Salary: $${dept.averageSalary.toLocaleString()}\n`;
              responseMessage += `   - Unique Roles: ${dept.uniqueRoles}\n\n`;
            });
          }

          return {
            success: true,
            output: responseMessage,
            toolsUsed,
            tokensUsed: this.estimateTokenUsage(input, result + responseMessage),
          };
        }
      }

      // Use the parent execute method for complex requests
      return await super.execute(input, sessionId);

    } catch (error) {
      console.error('HRM management agent error:', error);
      return {
        success: false,
        output: "",
        error: error instanceof Error ? error.message : "Unknown error occurred during HRM management",
        tokensUsed: this.estimateTokenUsage(input, ""),
      };
    }
  }
}