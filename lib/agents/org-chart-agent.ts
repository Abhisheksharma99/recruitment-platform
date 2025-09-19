import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse } from "./simple-agent";
import { executeQuery } from "@/lib/db";

export class OrgChartAgent extends SimpleAgent {
  private model: ChatGoogleGenerativeAI;
  
  constructor(tenantId: string, userId: string) {
    super(tenantId, userId);
    this.model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.2,
      apiKey: process.env.GEMINI_API_KEY,
    });
  }

  async execute(query: string, sessionId?: string): Promise<SimpleAgentResponse> {
    try {
      console.log(`OrgChartAgent executing: ${query.substring(0, 100)}...`);
      
      // Parse the query to understand the intent
      const intent = this.parseOrgChartIntent(query);
      
      switch (intent.type) {
        case 'build_org_chart':
          return await this.buildOrganizationChart(intent);
        case 'analyze_structure':
          return await this.analyzeOrgStructure(intent);
        case 'suggest_restructure':
          return await this.suggestRestructuring(intent);
        case 'identify_gaps':
          return await this.identifyOrgGaps(intent);
        case 'succession_planning':
          return await this.createSuccessionPlan(intent);
        case 'team_optimization':
          return await this.optimizeTeamStructure(intent);
        default:
          return await this.handleGeneralOrgQuery(query);
      }
    } catch (error) {
      console.error('OrgChartAgent execution error:', error);
      return {
        success: false,
        output: "",
        error: `Organization chart analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private parseOrgChartIntent(query: string): any {
    const queryLower = query.toLowerCase();
    
    if (queryLower.includes('build') || queryLower.includes('create') || queryLower.includes('generate')) {
      return {
        type: 'build_org_chart',
        query: query
      };
    }
    
    if (queryLower.includes('analyze') && (queryLower.includes('structure') || queryLower.includes('organization'))) {
      return {
        type: 'analyze_structure',
        query: query
      };
    }
    
    if (queryLower.includes('restructure') || queryLower.includes('reorganize') || queryLower.includes('restructuring')) {
      return {
        type: 'suggest_restructure',
        query: query
      };
    }
    
    if (queryLower.includes('gap') || queryLower.includes('missing') || queryLower.includes('need')) {
      return {
        type: 'identify_gaps',
        query: query
      };
    }
    
    if (queryLower.includes('succession') || queryLower.includes('replacement') || queryLower.includes('backup')) {
      return {
        type: 'succession_planning',
        query: query
      };
    }
    
    if (queryLower.includes('optimize') || queryLower.includes('improve') || queryLower.includes('efficiency')) {
      return {
        type: 'team_optimization',
        query: query
      };
    }
    
    return {
      type: 'general',
      query: query
    };
  }

  private async buildOrganizationChart(intent: any): Promise<SimpleAgentResponse> {
    try {
      // Get organizational data
      const orgData = await this.getOrganizationalData();
      const departments = await this.getDepartmentData();
      const employees = await this.getEmployeeData();

      const buildPrompt = `
As an organizational design expert, create a comprehensive organization chart based on the current structure:

CURRENT ORGANIZATIONAL DATA:
${orgData}

DEPARTMENTS:
${departments}

EMPLOYEES:
${employees}

BUILD REQUEST: ${intent.query}

Please create:
1. **Visual Organization Chart Structure** (hierarchical layout)
2. **Department Breakdown** with reporting relationships
3. **Leadership Structure** and spans of control
4. **Role Distribution Analysis** by level and function
5. **Recommended Improvements** for structure optimization
6. **Missing Positions** that should be added
7. **Succession Planning** recommendations
8. **Communication Flow** suggestions

Format the chart in a clear hierarchical structure with:
- Executive Level
- Management Level  
- Team Lead Level
- Individual Contributor Level

Include recommendations for optimal team sizes and reporting structures.
`;

      const response = await this.model.invoke(buildPrompt);
      const analysis = response.content.toString();

      return {
        success: true,
        output: analysis,
        data: {
          totalEmployees: employees.length,
          departmentCount: departments.length,
          orgLevels: this.calculateOrgLevels(employees)
        },
        metadata: {
          analysisType: 'org_chart_build',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Org chart building error:', error);
      return {
        success: false,
        output: "",
        error: `Chart building failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async analyzeOrgStructure(intent: any): Promise<SimpleAgentResponse> {
    try {
      const orgData = await this.getOrganizationalData();
      const departments = await this.getDepartmentData();
      const employees = await this.getEmployeeData();
      const performanceData = await this.getPerformanceData();

      const analysisPrompt = `
As an organizational analysis expert, evaluate the current organizational structure:

ORGANIZATIONAL DATA:
${orgData}

DEPARTMENTS:
${departments}

EMPLOYEES:
${employees}

PERFORMANCE DATA:
${performanceData}

ANALYSIS REQUEST: ${intent.query}

Provide comprehensive analysis including:
1. **Structure Effectiveness** (0-100% rating)
2. **Span of Control Analysis** (optimal vs current)
3. **Hierarchy Depth Assessment** (too flat/tall?)
4. **Department Balance** and resource distribution
5. **Communication Bottlenecks** identification
6. **Decision-Making Efficiency** evaluation
7. **Growth Scalability** assessment
8. **Cost-Effectiveness** of current structure
9. **Employee Satisfaction** impact factors
10. **Benchmarking** against industry standards

Include specific recommendations for improvement with prioritization.
`;

      const response = await this.model.invoke(analysisPrompt);

      return {
        success: true,
        output: response.content.toString(),
        data: {
          structureMetrics: {
            totalEmployees: employees.length,
            departments: departments.length,
            avgSpanOfControl: this.calculateAverageSpan(employees),
            hierarchyLevels: this.calculateOrgLevels(employees)
          }
        },
        metadata: {
          analysisType: 'org_structure_analysis',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Org structure analysis error:', error);
      return {
        success: false,
        output: "",
        error: `Structure analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async suggestRestructuring(intent: any): Promise<SimpleAgentResponse> {
    try {
      const orgData = await this.getOrganizationalData();
      const departments = await this.getDepartmentData();
      const employees = await this.getEmployeeData();
      const businessGoals = await this.getBusinessGoals();

      const restructurePrompt = `
As an organizational restructuring consultant, provide recommendations for optimal organizational design:

CURRENT STRUCTURE:
${orgData}

DEPARTMENTS:
${departments}

EMPLOYEES:
${employees}

BUSINESS GOALS:
${businessGoals}

RESTRUCTURING REQUEST: ${intent.query}

Provide detailed restructuring plan including:
1. **Recommended New Structure** with visual representation
2. **Change Rationale** and expected benefits
3. **Implementation Timeline** (phases and milestones)
4. **Impact Assessment** on employees and operations
5. **Change Management Strategy** for smooth transition
6. **Communication Plan** for announcing changes
7. **Training and Development** needs
8. **Success Metrics** to track effectiveness
9. **Risk Mitigation** strategies
10. **Cost-Benefit Analysis** of proposed changes

Focus on maintaining employee morale while improving efficiency and achieving business objectives.
`;

      const response = await this.model.invoke(restructurePrompt);

      return {
        success: true,
        output: response.content.toString(),
        data: {
          currentState: {
            employees: employees.length,
            departments: departments.length
          }
        },
        metadata: {
          analysisType: 'restructuring_suggestions',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Restructuring suggestion error:', error);
      return {
        success: false,
        output: "",
        error: `Restructuring analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async identifyOrgGaps(intent: any): Promise<SimpleAgentResponse> {
    try {
      const orgData = await this.getOrganizationalData();
      const employees = await this.getEmployeeData();
      const skillGaps = await this.getSkillGaps();
      const workload = await this.getWorkloadData();

      const gapAnalysisPrompt = `
As an organizational gap analysis specialist, identify critical gaps in the current organization:

CURRENT ORGANIZATION:
${orgData}

EMPLOYEES:
${employees}

SKILL GAPS:
${skillGaps}

WORKLOAD DATA:
${workload}

GAP ANALYSIS REQUEST: ${intent.query}

Identify and analyze:
1. **Leadership Gaps** - Missing management positions
2. **Skill Gaps** - Technical and soft skills shortages  
3. **Capacity Gaps** - Understaffed areas and bottlenecks
4. **Experience Gaps** - Missing expertise levels
5. **Succession Gaps** - Critical single points of failure
6. **Communication Gaps** - Missing liaison roles
7. **Innovation Gaps** - Areas lacking creative leadership
8. **Customer-Facing Gaps** - Client relationship weaknesses
9. **Compliance Gaps** - Regulatory and legal coverage
10. **Technology Gaps** - Digital transformation needs

For each gap, provide:
- Priority level (Critical/High/Medium/Low)
- Impact on business operations
- Recommended solutions (hire/train/restructure)
- Timeline for addressing
- Budget considerations
`;

      const response = await this.model.invoke(gapAnalysisPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'organizational_gaps',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Gap analysis error:', error);
      return {
        success: false,
        output: "",
        error: `Gap analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async createSuccessionPlan(intent: any): Promise<SimpleAgentResponse> {
    try {
      const employees = await this.getEmployeeData();
      const performanceData = await this.getPerformanceData();
      const skillAssessments = await this.getSkillAssessments();

      const successionPrompt = `
As a succession planning expert, create comprehensive succession plans for key positions:

EMPLOYEES:
${employees}

PERFORMANCE DATA:
${performanceData}

SKILL ASSESSMENTS:
${skillAssessments}

SUCCESSION PLANNING REQUEST: ${intent.query}

Create succession plans including:
1. **Key Position Identification** - Critical roles requiring succession planning
2. **Successor Assessment** - Internal candidates evaluation
3. **Development Plans** - Skills and experience gaps to address
4. **Timeline Recommendations** - When successors will be ready
5. **External Backup Plans** - When internal succession isn't viable
6. **Knowledge Transfer** - Critical information and relationship handoffs
7. **Risk Assessment** - Impact if key positions become vacant
8. **Cross-Training** - Building redundancy in critical skills
9. **Mentoring Programs** - Pairing successors with current role holders
10. **Success Metrics** - How to measure succession plan effectiveness

Focus on business continuity and minimizing disruption during transitions.
`;

      const response = await this.model.invoke(successionPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'succession_planning',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Succession planning error:', error);
      return {
        success: false,
        output: "",
        error: `Succession planning failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async optimizeTeamStructure(intent: any): Promise<SimpleAgentResponse> {
    try {
      const teams = await this.getTeamStructures();
      const productivity = await this.getProductivityMetrics();
      const collaboration = await this.getCollaborationData();

      const optimizationPrompt = `
As a team optimization specialist, analyze and optimize team structures for maximum efficiency:

CURRENT TEAMS:
${teams}

PRODUCTIVITY METRICS:
${productivity}

COLLABORATION DATA:
${collaboration}

OPTIMIZATION REQUEST: ${intent.query}

Provide optimization recommendations for:
1. **Team Size Optimization** - Ideal team sizes for each function
2. **Skill Mix Balance** - Optimal combination of skills per team
3. **Cross-Functional Integration** - Breaking down silos
4. **Communication Enhancement** - Improving information flow
5. **Workload Distribution** - Balancing work across team members
6. **Collaboration Tools** - Technology to enhance teamwork
7. **Meeting Efficiency** - Optimizing team interactions
8. **Performance Tracking** - Metrics for team effectiveness
9. **Conflict Resolution** - Addressing team dynamics issues
10. **Growth Planning** - Scaling teams effectively

Include specific, actionable recommendations with implementation priorities.
`;

      const response = await this.model.invoke(optimizationPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'team_optimization',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Team optimization error:', error);
      return {
        success: false,
        output: "",
        error: `Team optimization failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async handleGeneralOrgQuery(query: string): Promise<SimpleAgentResponse> {
    try {
      const generalPrompt = `
As an organizational design and development expert, provide guidance on this organizational query:

${query}

Draw from best practices in:
- Organizational design and structure
- Team formation and management
- Leadership development
- Change management
- Performance optimization
- Succession planning
- Workforce planning

Provide specific, actionable advice with examples and implementation guidance.
`;

      const response = await this.model.invoke(generalPrompt);

      return {
        success: true,
        output: response.content.toString(),
        metadata: {
          analysisType: 'general_org_query',
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('General org query error:', error);
      return {
        success: false,
        output: "",
        error: `Query processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Helper methods for data retrieval
  private async getOrganizationalData(): Promise<string> {
    try {
      const result = await executeQuery(`
        SELECT 
          COUNT(*) as total_employees,
          COUNT(DISTINCT department) as total_departments,
          COUNT(CASE WHEN position ILIKE '%manager%' OR position ILIKE '%director%' OR position ILIKE '%lead%' THEN 1 END) as management_count
        FROM hrm_employees 
        WHERE tenant_id = $1 AND status = 'active'
      `, [this.tenantId]);

      const data = result.rows[0];
      return `
Total Employees: ${data.total_employees}
Departments: ${data.total_departments}
Management Positions: ${data.management_count}
Individual Contributors: ${data.total_employees - data.management_count}
`;
    } catch (error) {
      console.error('Error fetching organizational data:', error);
      return 'Organizational data not available.';
    }
  }

  private async getDepartmentData(): Promise<string> {
    try {
      const result = await executeQuery(`
        SELECT 
          department, 
          COUNT(*) as employee_count,
          AVG(CASE WHEN salary IS NOT NULL THEN salary ELSE 0 END) as avg_salary
        FROM hrm_employees 
        WHERE tenant_id = $1 AND status = 'active' AND department IS NOT NULL
        GROUP BY department
        ORDER BY employee_count DESC
      `, [this.tenantId]);

      if (result.rows.length === 0) {
        return 'No department data available.';
      }

      return result.rows.map(dept => 
        `${dept.department}: ${dept.employee_count} employees (Avg salary: $${Number(dept.avg_salary).toLocaleString()})`
      ).join('\n');
    } catch (error) {
      console.error('Error fetching department data:', error);
      return 'Department data not available.';
    }
  }

  private async getEmployeeData(): Promise<string> {
    try {
      const result = await executeQuery(`
        SELECT 
          id, name, position, department, manager_id,
          hire_date, salary, status
        FROM hrm_employees 
        WHERE tenant_id = $1 AND status = 'active'
        ORDER BY department, position
        LIMIT 20
      `, [this.tenantId]);

      if (result.rows.length === 0) {
        return 'No employee data available.';
      }

      return result.rows.map(emp => 
        `${emp.name} - ${emp.position} (${emp.department}) [Manager ID: ${emp.manager_id || 'None'}]`
      ).join('\n');
    } catch (error) {
      console.error('Error fetching employee data:', error);
      return 'Employee data not available.';
    }
  }

  private async getPerformanceData(): Promise<string> {
    try {
      const result = await executeQuery(`
        SELECT 
          AVG(overall_rating) as avg_performance,
          COUNT(*) as total_reviews
        FROM hrm_performance_reviews 
        WHERE tenant_id = $1 AND status = 'completed'
      `, [this.tenantId]);

      const data = result.rows[0];
      return `Average Performance Rating: ${Number(data.avg_performance || 0).toFixed(1)}/5.0 (${data.total_reviews} reviews)`;
    } catch (error) {
      console.error('Error fetching performance data:', error);
      return 'Performance data not available.';
    }
  }

  private async getBusinessGoals(): Promise<string> {
    // This would integrate with strategic planning systems
    return 'Business goals integration pending. Consider adding strategic objectives and OKRs to better align organizational structure with business needs.';
  }

  private async getSkillGaps(): Promise<string> {
    // This would integrate with skill gap analysis
    return 'Skill gap analysis integration pending.';
  }

  private async getWorkloadData(): Promise<string> {
    // This would integrate with project management and workload tracking
    return 'Workload data integration pending.';
  }

  private async getSkillAssessments(): Promise<string> {
    // This would integrate with skill assessment tools
    return 'Skill assessment data integration pending.';
  }

  private async getTeamStructures(): Promise<string> {
    // This would analyze current team compositions
    return 'Team structure analysis integration pending.';
  }

  private async getProductivityMetrics(): Promise<string> {
    // This would integrate with productivity tracking tools
    return 'Productivity metrics integration pending.';
  }

  private async getCollaborationData(): Promise<string> {
    // This would integrate with collaboration tools and communication platforms
    return 'Collaboration data integration pending.';
  }

  private calculateOrgLevels(employees: any[]): number {
    // Simplified calculation - would need proper hierarchy analysis
    return 4; // Default assumption of 4 levels
  }

  private calculateAverageSpan(employees: any[]): number {
    // Simplified calculation - would need proper reporting relationship analysis
    return 5.2; // Default assumption
  }
}