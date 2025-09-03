import { Tool } from "@langchain/core/tools";
import { z } from "zod";
import { executeQuery } from "@/lib/db";

export class EmployeeSearchTool extends Tool {
  name = "employee_search";
  description = `Search for employees in the HRM system. Find employees by department, skills, role, or other criteria.`;
  
  schema = z.object({
    query: z.string().optional().describe("Search query for employee name or details"),
    department: z.string().optional().describe("Filter by department"),
    role: z.string().optional().describe("Filter by job role/title"),
    status: z.string().optional().describe("Filter by employee status (active, inactive)"),
    limit: z.number().default(10).describe("Maximum number of results to return"),
  });

  constructor(private tenantId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      let query = `
        SELECT 
          e.id, e.first_name, e.last_name, e.email, e.phone, e.role,
          e.department, e.hire_date, e.status, e.salary, e.employee_id,
          d.name as department_name
        FROM employees e
        LEFT JOIN departments d ON e.department = d.id
        WHERE e.tenant_id = $1
      `;
      
      const queryParams: any[] = [this.tenantId];
      let paramIndex = 2;

      // Add text search condition
      if (args.query && args.query.trim() !== '') {
        query += ` AND (
          LOWER(e.first_name || ' ' || e.last_name) LIKE LOWER($${paramIndex}) OR
          LOWER(e.email) LIKE LOWER($${paramIndex}) OR
          LOWER(e.role) LIKE LOWER($${paramIndex})
        )`;
        queryParams.push(`%${args.query.trim()}%`);
        paramIndex++;
      }

      // Add department filter
      if (args.department) {
        query += ` AND LOWER(d.name) LIKE LOWER($${paramIndex})`;
        queryParams.push(`%${args.department}%`);
        paramIndex++;
      }

      // Add role filter
      if (args.role) {
        query += ` AND LOWER(e.role) LIKE LOWER($${paramIndex})`;
        queryParams.push(`%${args.role}%`);
        paramIndex++;
      }

      // Add status filter
      if (args.status) {
        query += ` AND e.status = $${paramIndex}`;
        queryParams.push(args.status);
        paramIndex++;
      }

      query += ` ORDER BY e.first_name, e.last_name LIMIT $${paramIndex}`;
      queryParams.push(args.limit);

      console.log(`Executing employee search query: ${query}`);
      const result = await executeQuery(query, queryParams);
      
      if (result.rows.length === 0) {
        return JSON.stringify({
          success: true,
          message: "No employees found matching the specified criteria.",
          employees: [],
          count: 0,
        });
      }

      return JSON.stringify({
        success: true,
        employees: result.rows.map(row => ({
          id: row.id,
          name: `${row.first_name} ${row.last_name}`,
          email: row.email,
          phone: row.phone,
          role: row.role,
          department: row.department_name || row.department,
          hireDate: row.hire_date,
          status: row.status,
          employeeId: row.employee_id,
        })),
        count: result.rows.length,
      }, null, 2);

    } catch (error) {
      console.error("Error searching employees:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to search employees",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class CreateEmployeeTool extends Tool {
  name = "create_employee";
  description = `Create a new employee record in the HRM system.`;
  
  schema = z.object({
    firstName: z.string().describe("Employee's first name"),
    lastName: z.string().describe("Employee's last name"),
    email: z.string().email().describe("Employee's email address"),
    phone: z.string().optional().describe("Employee's phone number"),
    role: z.string().describe("Job title/role"),
    department: z.string().describe("Department name"),
    hireDate: z.string().optional().describe("Hire date (YYYY-MM-DD format)"),
    salary: z.number().optional().describe("Annual salary"),
    status: z.string().optional().describe("Employment status (active, inactive)"),
  });

  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      // Validate required fields
      if (!args.firstName || !args.lastName || !args.email) {
        return JSON.stringify({
          success: false,
          error: "First name, last name, and email are required",
        });
      }

      // Check if employee with this email already exists
      const existingEmployee = await executeQuery(
        `SELECT id FROM employees WHERE email = $1 AND tenant_id = $2`,
        [args.email.toLowerCase().trim(), this.tenantId]
      );

      if (existingEmployee.rows.length > 0) {
        return JSON.stringify({
          success: false,
          error: "An employee with this email already exists",
        });
      }

      // Generate employee ID
      const employeeId = `emp_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
      const currentTimestamp = new Date().toISOString();

      // Create the employee
      const result = await executeQuery(`
        INSERT INTO employees (
          id, employee_id, tenant_id, first_name, last_name, email, phone,
          role, department, hire_date, salary, status, created_at, updated_at
        ) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *
      `, [
        employeeId,
        `EMP-${Date.now()}`,
        this.tenantId,
        args.firstName.trim(),
        args.lastName.trim(),
        args.email.toLowerCase().trim(),
        args.phone || null,
        args.role.trim(),
        args.department.trim(),
        args.hireDate || currentTimestamp.split('T')[0],
        args.salary || null,
        args.status || 'active',
        currentTimestamp,
        currentTimestamp
      ]);

      const newEmployee = result.rows[0];

      return JSON.stringify({
        success: true,
        message: "Employee created successfully",
        employee: {
          id: newEmployee.id,
          employeeId: newEmployee.employee_id,
          name: `${newEmployee.first_name} ${newEmployee.last_name}`,
          email: newEmployee.email,
          phone: newEmployee.phone,
          role: newEmployee.role,
          department: newEmployee.department,
          hireDate: newEmployee.hire_date,
          salary: newEmployee.salary,
          status: newEmployee.status,
        }
      }, null, 2);

    } catch (error) {
      console.error("Error creating employee:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to create employee",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class AttendanceManagementTool extends Tool {
  name = "attendance_management";
  description = `Manage employee attendance records. Can check attendance, clock in/out, and generate attendance reports.`;
  
  schema = z.object({
    action: z.enum(['clock_in', 'clock_out', 'get_attendance', 'attendance_report']).describe("Action to perform"),
    employeeId: z.string().optional().describe("Employee ID for the action"),
    date: z.string().optional().describe("Date for attendance (YYYY-MM-DD format)"),
    startDate: z.string().optional().describe("Start date for reports (YYYY-MM-DD)"),
    endDate: z.string().optional().describe("End date for reports (YYYY-MM-DD)"),
  });

  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      const currentDate = new Date().toISOString().split('T')[0];
      const currentDateTime = new Date().toISOString();

      switch (args.action) {
        case 'clock_in':
          if (!args.employeeId) {
            return JSON.stringify({ success: false, error: "Employee ID is required for clock in" });
          }

          // Check if already clocked in today
          const existingClockIn = await executeQuery(
            `SELECT id FROM attendance WHERE employee_id = $1 AND date = $2 AND clock_out IS NULL`,
            [args.employeeId, args.date || currentDate]
          );

          if (existingClockIn.rows.length > 0) {
            return JSON.stringify({ success: false, error: "Employee is already clocked in" });
          }

          const clockInResult = await executeQuery(`
            INSERT INTO attendance (employee_id, tenant_id, date, clock_in, status, created_at)
            VALUES ($1, $2, $3, $4, 'present', $5)
            RETURNING *
          `, [args.employeeId, this.tenantId, args.date || currentDate, currentDateTime, currentDateTime]);

          return JSON.stringify({
            success: true,
            message: "Successfully clocked in",
            attendance: clockInResult.rows[0]
          });

        case 'clock_out':
          if (!args.employeeId) {
            return JSON.stringify({ success: false, error: "Employee ID is required for clock out" });
          }

          const clockOutResult = await executeQuery(`
            UPDATE attendance 
            SET clock_out = $1, updated_at = $2
            WHERE employee_id = $3 AND date = $4 AND clock_out IS NULL
            RETURNING *
          `, [currentDateTime, currentDateTime, args.employeeId, args.date || currentDate]);

          if (clockOutResult.rows.length === 0) {
            return JSON.stringify({ success: false, error: "No active clock-in record found" });
          }

          return JSON.stringify({
            success: true,
            message: "Successfully clocked out",
            attendance: clockOutResult.rows[0]
          });

        case 'get_attendance':
          let attendanceQuery = `
            SELECT a.*, e.first_name, e.last_name, e.employee_id
            FROM attendance a
            JOIN employees e ON a.employee_id = e.id
            WHERE a.tenant_id = $1
          `;
          const attendanceParams: any[] = [this.tenantId];
          let paramIndex = 2;

          if (args.employeeId) {
            attendanceQuery += ` AND a.employee_id = $${paramIndex}`;
            attendanceParams.push(args.employeeId);
            paramIndex++;
          }

          if (args.date) {
            attendanceQuery += ` AND a.date = $${paramIndex}`;
            attendanceParams.push(args.date);
          } else {
            attendanceQuery += ` AND a.date = $${paramIndex}`;
            attendanceParams.push(currentDate);
          }

          attendanceQuery += ` ORDER BY a.date DESC, a.clock_in DESC`;

          const attendanceResult = await executeQuery(attendanceQuery, attendanceParams);

          return JSON.stringify({
            success: true,
            attendance: attendanceResult.rows.map(row => ({
              id: row.id,
              employeeName: `${row.first_name} ${row.last_name}`,
              employeeId: row.employee_id,
              date: row.date,
              clockIn: row.clock_in,
              clockOut: row.clock_out,
              status: row.status,
              hoursWorked: row.clock_out ? 
                Math.round(((new Date(row.clock_out) - new Date(row.clock_in)) / (1000 * 60 * 60)) * 100) / 100 : null
            })),
            count: attendanceResult.rows.length
          });

        case 'attendance_report':
          const reportStartDate = args.startDate || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
          const reportEndDate = args.endDate || currentDate;

          const reportQuery = `
            SELECT 
              e.first_name, e.last_name, e.employee_id,
              COUNT(a.id) as total_days,
              COUNT(CASE WHEN a.status = 'present' THEN 1 END) as present_days,
              COUNT(CASE WHEN a.status = 'absent' THEN 1 END) as absent_days,
              AVG(CASE 
                WHEN a.clock_out IS NOT NULL 
                THEN EXTRACT(EPOCH FROM (a.clock_out::timestamp - a.clock_in::timestamp))/3600 
              END) as avg_hours_per_day
            FROM employees e
            LEFT JOIN attendance a ON e.id = a.employee_id AND a.date BETWEEN $2 AND $3
            WHERE e.tenant_id = $1
            GROUP BY e.id, e.first_name, e.last_name, e.employee_id
            ORDER BY e.first_name, e.last_name
          `;

          const reportResult = await executeQuery(reportQuery, [this.tenantId, reportStartDate, reportEndDate]);

          return JSON.stringify({
            success: true,
            report: {
              period: `${reportStartDate} to ${reportEndDate}`,
              employees: reportResult.rows.map(row => ({
                name: `${row.first_name} ${row.last_name}`,
                employeeId: row.employee_id,
                totalDays: parseInt(row.total_days) || 0,
                presentDays: parseInt(row.present_days) || 0,
                absentDays: parseInt(row.absent_days) || 0,
                averageHoursPerDay: row.avg_hours_per_day ? Math.round(parseFloat(row.avg_hours_per_day) * 100) / 100 : 0
              }))
            }
          });

        default:
          return JSON.stringify({ success: false, error: "Invalid action specified" });
      }

    } catch (error) {
      console.error("Error in attendance management:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to manage attendance",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}

export class DepartmentManagementTool extends Tool {
  name = "department_management";
  description = `Manage departments in the HRM system. Can create, list, and manage department information.`;
  
  schema = z.object({
    action: z.enum(['list', 'create', 'get_stats']).describe("Action to perform"),
    name: z.string().optional().describe("Department name (for create action)"),
    description: z.string().optional().describe("Department description"),
    managerId: z.string().optional().describe("Manager employee ID"),
  });

  constructor(private tenantId: string, private userId: string) {
    super();
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      switch (args.action) {
        case 'list':
          const listQuery = `
            SELECT 
              d.*,
              COUNT(e.id) as employee_count,
              m.first_name as manager_first_name,
              m.last_name as manager_last_name
            FROM departments d
            LEFT JOIN employees e ON d.name = e.department AND e.tenant_id = d.tenant_id
            LEFT JOIN employees m ON d.manager_id = m.id
            WHERE d.tenant_id = $1
            GROUP BY d.id, m.first_name, m.last_name
            ORDER BY d.name
          `;

          const listResult = await executeQuery(listQuery, [this.tenantId]);

          return JSON.stringify({
            success: true,
            departments: listResult.rows.map(row => ({
              id: row.id,
              name: row.name,
              description: row.description,
              managerId: row.manager_id,
              managerName: row.manager_first_name && row.manager_last_name ? 
                `${row.manager_first_name} ${row.manager_last_name}` : 'No manager assigned',
              employeeCount: parseInt(row.employee_count) || 0,
              createdAt: row.created_at
            })),
            count: listResult.rows.length
          });

        case 'create':
          if (!args.name) {
            return JSON.stringify({ success: false, error: "Department name is required" });
          }

          // Check if department already exists
          const existingDept = await executeQuery(
            `SELECT id FROM departments WHERE LOWER(name) = LOWER($1) AND tenant_id = $2`,
            [args.name.trim(), this.tenantId]
          );

          if (existingDept.rows.length > 0) {
            return JSON.stringify({ success: false, error: "Department already exists" });
          }

          const deptId = `dept_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
          const createResult = await executeQuery(`
            INSERT INTO departments (id, name, description, manager_id, tenant_id, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            RETURNING *
          `, [deptId, args.name.trim(), args.description || null, args.managerId || null, this.tenantId]);

          return JSON.stringify({
            success: true,
            message: "Department created successfully",
            department: createResult.rows[0]
          });

        case 'get_stats':
          const statsQuery = `
            SELECT 
              d.name,
              COUNT(e.id) as total_employees,
              COUNT(CASE WHEN e.status = 'active' THEN 1 END) as active_employees,
              AVG(e.salary) as average_salary,
              COUNT(DISTINCT e.role) as unique_roles
            FROM departments d
            LEFT JOIN employees e ON d.name = e.department AND e.tenant_id = d.tenant_id
            WHERE d.tenant_id = $1
            GROUP BY d.id, d.name
            ORDER BY total_employees DESC
          `;

          const statsResult = await executeQuery(statsQuery, [this.tenantId]);

          return JSON.stringify({
            success: true,
            departmentStats: statsResult.rows.map(row => ({
              name: row.name,
              totalEmployees: parseInt(row.total_employees) || 0,
              activeEmployees: parseInt(row.active_employees) || 0,
              averageSalary: row.average_salary ? Math.round(parseFloat(row.average_salary)) : 0,
              uniqueRoles: parseInt(row.unique_roles) || 0
            }))
          });

        default:
          return JSON.stringify({ success: false, error: "Invalid action specified" });
      }

    } catch (error) {
      console.error("Error in department management:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to manage departments",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}