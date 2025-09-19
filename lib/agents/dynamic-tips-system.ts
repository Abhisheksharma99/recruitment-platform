interface ContextualTip {
  id: string;
  message: string;
  category: string;
  priority: number;
  conditions: {
    userRole?: string[];
    currentPage?: string[];
    intentType?: string[];
    timeOfDay?: string[];
    dayOfWeek?: string[];
  };
  actionSuggestion?: string;
  learnMoreUrl?: string;
}

export class DynamicTipsSystem {
  private tips: ContextualTip[] = [];

  constructor() {
    this.initializeTips();
  }

  private initializeTips() {
    this.tips = [
      // Resume Processing Tips
      {
        id: 'resume_processing_upload',
        message: "📄 Resume Tip: I can process any resume file (PDF, DOCX, TXT) and automatically create candidate profiles!",
        category: 'resume_processing',
        priority: 9,
        conditions: { intentType: ['resume_processing'] },
        actionSuggestion: "Try: 'Process resume file and add candidate'"
      },
      {
        id: 'resume_matching_bulk',
        message: "💡 Pro Tip: Upload multiple resumes at once and I'll analyze them against any job description in seconds!",
        category: 'resume_matching',
        priority: 8,
        conditions: { intentType: ['resume_matching', 'resume_processing'] },
        actionSuggestion: "Try: 'Analyze these 10 resumes for the Senior Developer position'"
      },
      {
        id: 'resume_smart_filtering',
        message: "🎯 Smart Tip: I can filter candidates by specific skills, experience level, or location automatically!",
        category: 'candidate_search',
        priority: 7,
        conditions: { intentType: ['candidate_search'] },
        actionSuggestion: "Try: 'Find React developers with 5+ years experience in New York'"
      },

      // Admin Management Tips
      {
        id: 'admin_bulk_operations',
        message: "⚡ Admin Tip: I can perform bulk operations like adding multiple users, exporting data, or updating settings across your platform!",
        category: 'admin_management',
        priority: 9,
        conditions: { userRole: ['admin'], intentType: ['admin_management'] },
        actionSuggestion: "Try: 'Export all user data to CSV' or 'Add 5 new recruiters to the system'"
      },
      {
        id: 'admin_analytics_insights',
        message: "📊 Insight Tip: I can generate detailed analytics reports and identify trends in your recruitment data!",
        category: 'analytics',
        priority: 8,
        conditions: { userRole: ['admin'], intentType: ['analytics_insights'] },
        actionSuggestion: "Try: 'Show me hiring trends for this quarter' or 'Generate conversion rate report'"
      },

      // Scheduling Tips
      {
        id: 'scheduling_smart_suggestions',
        message: "🕒 Scheduling Tip: I can find optimal interview times by checking everyone's availability and suggesting the best slots!",
        category: 'scheduling',
        priority: 8,
        conditions: { intentType: ['scheduling'] },
        actionSuggestion: "Try: 'Schedule interview with John Smith for next week' or 'Find best time for team interview'"
      },
      {
        id: 'scheduling_automation',
        message: "🤖 Automation Tip: Set up automated interview reminders and follow-ups to never miss important meetings!",
        category: 'scheduling',
        priority: 7,
        conditions: { intentType: ['scheduling'], userRole: ['recruiter', 'admin'] },
        actionSuggestion: "Try: 'Set up automated reminders for all interviews' or 'Create recurring meeting slots'"
      },

      // Communication Tips
      {
        id: 'communication_templates',
        message: "📝 Communication Tip: I can create personalized email templates and send bulk messages to candidates!",
        category: 'communication',
        priority: 8,
        conditions: { intentType: ['communication'] },
        actionSuggestion: "Try: 'Create interview invitation template' or 'Send follow-up to all candidates'"
      },
      {
        id: 'communication_tracking',
        message: "📈 Tracking Tip: Monitor your email open rates and response rates to optimize your communication strategy!",
        category: 'communication',
        priority: 6,
        conditions: { intentType: ['communication'], userRole: ['recruiter', 'admin'] },
        actionSuggestion: "Try: 'Show communication analytics' or 'Which templates have best open rates?'"
      },

      // Pipeline Management Tips
      {
        id: 'pipeline_automation',
        message: "🔄 Pipeline Tip: I can automatically move candidates through pipeline stages based on their progress!",
        category: 'pipeline',
        priority: 8,
        conditions: { intentType: ['application_pipeline'] },
        actionSuggestion: "Try: 'Move all interviewed candidates to next stage' or 'Set up automatic stage progression'"
      },
      {
        id: 'pipeline_analytics',
        message: "📊 Pipeline Insight: Track conversion rates at each stage to identify bottlenecks in your hiring process!",
        category: 'pipeline',
        priority: 7,
        conditions: { intentType: ['application_pipeline', 'analytics_insights'] },
        actionSuggestion: "Try: 'Show pipeline conversion rates' or 'Where are candidates dropping off?'"
      },

      // Wellbeing Tips
      {
        id: 'wellbeing_pulse_automation',
        message: "💚 Wellbeing Tip: Set up automated pulse surveys to regularly check on your team's mental health and satisfaction!",
        category: 'wellbeing',
        priority: 9,
        conditions: { intentType: ['wellbeing'], userRole: ['admin', 'hr'] },
        actionSuggestion: "Try: 'Create monthly wellbeing survey' or 'Check team stress levels'"
      },
      {
        id: 'wellbeing_early_warning',
        message: "⚠️ Prevention Tip: I can identify early warning signs of burnout and suggest interventions before issues escalate!",
        category: 'wellbeing',
        priority: 8,
        conditions: { intentType: ['wellbeing'] },
        actionSuggestion: "Try: 'Check for burnout indicators' or 'Show team wellness trends'"
      },

      // Testing & Assessment Tips
      {
        id: 'testing_ai_review',
        message: "🧠 Assessment Tip: I can automatically review test submissions and provide detailed feedback to save you hours!",
        category: 'testing',
        priority: 8,
        conditions: { intentType: ['testing_assessment'] },
        actionSuggestion: "Try: 'Review all pending test submissions' or 'Generate assessment report for John'"
      },
      {
        id: 'testing_bulk_assign',
        message: "⚡ Efficiency Tip: Assign tests to multiple candidates at once based on their skills and job requirements!",
        category: 'testing',
        priority: 7,
        conditions: { intentType: ['testing_assessment'] },
        actionSuggestion: "Try: 'Assign JavaScript test to all frontend candidates' or 'Create custom test for this role'"
      },

      // Time-based Tips
      {
        id: 'morning_productivity',
        message: "🌅 Morning Boost: Start your day by reviewing yesterday's candidate interactions and planning today's interviews!",
        category: 'productivity',
        priority: 6,
        conditions: { timeOfDay: ['morning'] },
        actionSuggestion: "Try: 'Show yesterday's activity summary' or 'What's on my schedule today?'"
      },
      {
        id: 'friday_analytics',
        message: "📅 Weekly Wrap-up: Friday is perfect for reviewing weekly metrics and planning next week's recruitment strategy!",
        category: 'analytics',
        priority: 7,
        conditions: { dayOfWeek: ['friday'] },
        actionSuggestion: "Try: 'Generate weekly recruitment report' or 'Show this week's hiring progress'"
      },

      // Feature Discovery Tips - Always available
      {
        id: 'hidden_features',
        message: "🔍 Discovery Tip: I can access advanced features like VR onboarding, credential management, and predictive analytics!",
        category: 'features',
        priority: 9,
        conditions: {},
        actionSuggestion: "Show me advanced features"
      },
      {
        id: 'smart_candidate_search',
        message: "🎯 Smart Search: I can find candidates with specific skills and experience levels!",
        category: 'search',
        priority: 8,
        conditions: {},
        actionSuggestion: "Find Python developers with 5+ years"
      },
      {
        id: 'pipeline_automation',
        message: "⚡ Pipeline Power: I can move candidates through stages automatically!",
        category: 'automation',
        priority: 8,
        conditions: {},
        actionSuggestion: "Move all screened candidates to interview"
      },
      {
        id: 'export_data',
        message: "📊 Data Export: I can export any data to CSV, Excel, or PDF instantly!",
        category: 'export',
        priority: 7,
        conditions: {},
        actionSuggestion: "Export all candidates to Excel"
      },
      {
        id: 'integration_possibilities',
        message: "🔗 Integration Tip: I can help set up integrations with calendars, email systems, and external job boards!",
        category: 'integrations',
        priority: 6,
        conditions: { userRole: ['admin'] },
        actionSuggestion: "Try: 'Set up Google Calendar integration' or 'Configure email automation'"
      },

      // Context-specific Tips
      {
        id: 'candidate_page_actions',
        message: "👤 Candidate Actions: I can instantly move candidates to pipeline, send messages, or schedule interviews from here!",
        category: 'candidate_management',
        priority: 8,
        conditions: { currentPage: ['/candidates'] },
        actionSuggestion: "Try: 'Move Sarah to interview stage' or 'Send thank you message to all applicants'"
      },
      {
        id: 'job_page_actions',
        message: "💼 Job Actions: I can find matching candidates, create similar jobs, or generate new job descriptions!",
        category: 'job_management',
        priority: 8,
        conditions: { currentPage: ['/jobs'] },
        actionSuggestion: "Try: 'Find candidates for this Senior Developer role' or 'Create similar job posting'"
      },

      // Company Data Tips
      {
        id: 'company_data_extraction',
        message: "🏢 Company Tip: I can extract comprehensive company information from any website URL and auto-fill company forms!",
        category: 'company_data',
        priority: 8,
        conditions: { intentType: ['company_data', 'admin_management'] },
        actionSuggestion: "Try: 'Get company details for stripe.com'"
      },
      {
        id: 'company_bulk_research',
        message: "🔍 Research Tip: I can research multiple companies at once and provide detailed business intelligence!",
        category: 'company_data',
        priority: 7,
        conditions: { intentType: ['company_data'] },
        actionSuggestion: "Try: 'Gather details of hcl.com'"
      },
      {
        id: 'company_admin_page',
        message: "🏢 Admin Tip: I can help you manage companies - extract data from URLs, add new companies, or bulk operations!",
        category: 'company_management',
        priority: 9,
        conditions: { currentPage: ['/admin/companies'] },
        actionSuggestion: "Try: 'Extract company data from openai.com'"
      }
    ];
  }

  getTipsForContext(context: {
    userRole?: string;
    currentPage?: string;
    intentType?: string;
    timeOfDay?: string;
    dayOfWeek?: string;
  }): ContextualTip[] {
    console.log('🔍 Getting tips for context:', context);

    const currentTime = new Date();
    const hour = currentTime.getHours();
    const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const day = dayNames[currentTime.getDay()];

    // Auto-detect time and day if not provided
    const enrichedContext = {
      ...context,
      timeOfDay: context.timeOfDay || this.getTimeOfDay(hour),
      dayOfWeek: context.dayOfWeek || this.getDayOfWeek(day)
    };

    console.log('🔍 Enriched context:', enrichedContext);

    const filteredTips = this.tips.filter(tip => this.matchesConditions(tip, enrichedContext));
    console.log('🔍 Filtered tips:', filteredTips.length);

    const sortedTips = filteredTips
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 3); // Return top 3 most relevant tips

    console.log('🔍 Final tips:', sortedTips);
    return sortedTips;
  }

  private matchesConditions(tip: ContextualTip, context: any): boolean {
    const conditions = tip.conditions;

    // Check user role
    if (conditions.userRole && context.userRole) {
      if (!conditions.userRole.includes(context.userRole)) {
        return false;
      }
    }

    // Check current page
    if (conditions.currentPage && context.currentPage) {
      if (!conditions.currentPage.some(page => context.currentPage.includes(page))) {
        return false;
      }
    }

    // Check intent type
    if (conditions.intentType && context.intentType) {
      if (!conditions.intentType.includes(context.intentType)) {
        return false;
      }
    }

    // Check time of day
    if (conditions.timeOfDay && context.timeOfDay) {
      if (!conditions.timeOfDay.includes(context.timeOfDay)) {
        return false;
      }
    }

    // Check day of week
    if (conditions.dayOfWeek && context.dayOfWeek) {
      if (!conditions.dayOfWeek.includes(context.dayOfWeek)) {
        return false;
      }
    }

    return true;
  }

  private getTimeOfDay(hour: number): string {
    if (hour >= 5 && hour < 12) return 'morning';
    if (hour >= 12 && hour < 17) return 'afternoon';
    if (hour >= 17 && hour < 21) return 'evening';
    return 'night';
  }

  private getDayOfWeek(day: string): string {
    const dayMap: Record<string, string> = {
      'mon': 'monday',
      'tue': 'tuesday',
      'wed': 'wednesday',
      'thu': 'thursday',
      'fri': 'friday',
      'sat': 'saturday',
      'sun': 'sunday'
    };
    return dayMap[day] || day;
  }

  getRandomTip(category?: string): ContextualTip | null {
    let filteredTips = this.tips;

    if (category) {
      filteredTips = this.tips.filter(tip => tip.category === category);
    }

    if (filteredTips.length === 0) return null;

    const randomIndex = Math.floor(Math.random() * filteredTips.length);
    return filteredTips[randomIndex];
  }

  addCustomTip(tip: ContextualTip) {
    this.tips.push(tip);
  }

  getAllCategories(): string[] {
    return [...new Set(this.tips.map(tip => tip.category))];
  }
}

export const dynamicTipsSystem = new DynamicTipsSystem();