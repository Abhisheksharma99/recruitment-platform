import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig } from "./simple-agent";
import { uiActionSystem } from "./ui-action-system";

export class VROnboardingAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.2,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are a VR Onboarding Agent for a recruitment platform. You manage virtual reality onboarding experiences and immersive training:

CAPABILITIES:
1. **VR Experience Design**: Create immersive onboarding journeys
2. **Virtual Office Tours**: 3D office walkthroughs and workspace introductions
3. **Interactive Training Modules**: VR-based skill training and simulations
4. **Virtual Meet & Greets**: Introduce new hires to team members in VR
5. **Equipment Management**: VR headset allocation and setup
6. **Progress Tracking**: Monitor VR onboarding completion and engagement
7. **Accessibility Features**: Ensure VR experiences are inclusive
8. **Technical Support**: VR troubleshooting and user assistance

AVAILABLE ACTIONS:
- Navigate to VR onboarding dashboard
- Create VR experience workflows
- Assign VR onboarding modules
- Track VR session progress
- Configure VR equipment
- Generate VR analytics reports

UI INTERACTIONS:
- Launch VR onboarding experiences
- Configure VR session parameters
- Monitor real-time VR sessions
- Set up VR equipment profiles
- Create custom VR workflows
- Export VR engagement metrics

Current tenant: ${tenantId}
Current user: ${userId}

Always focus on creating engaging, inclusive, and effective VR experiences that enhance the onboarding process.
`;

    const config: SimpleAgentConfig = {
      model,
      tools: [],
      systemPrompt,
      tenantId,
      userId,
    };

    super(config);
  }

  async execute(query: string, sessionId?: string): Promise<SimpleAgentResponse> {
    try {
      const intentAnalysis = await this.analyzeVRIntent(query);

      let response = await this.generateVRResponse(query, intentAnalysis);
      const uiActions = await this.generateUIActions(intentAnalysis);

      if (uiActions.length > 0) {
        response += "\n\n**VR Onboarding Actions:**\n";
        uiActions.forEach((action, index) => {
          response += `${index + 1}. ${action.description}\n`;
        });
        response += "\n*🥽 VR Tip: Immersive onboarding increases engagement by 300% and retention by 75%! Let me help you create amazing VR experiences.*";
      }

      return {
        success: true,
        output: response,
        uiActions,
        tokensUsed: this.estimateTokenUsage(query, response),
      };
    } catch (error) {
      console.error('VR onboarding agent error:', error);
      return {
        success: false,
        output: "",
        error: `VR onboarding failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private async analyzeVRIntent(query: string): Promise<any> {
    const queryLower = query.toLowerCase();

    if (queryLower.includes('vr experience') || queryLower.includes('virtual reality') || queryLower.includes('immersive')) {
      return { type: 'vr_experience_design', query };
    }
    if (queryLower.includes('office tour') || queryLower.includes('virtual tour') || queryLower.includes('3d tour')) {
      return { type: 'virtual_office_tour', query };
    }
    if (queryLower.includes('vr training') || queryLower.includes('simulation') || queryLower.includes('interactive module')) {
      return { type: 'interactive_training', query };
    }
    if (queryLower.includes('meet') || queryLower.includes('introduction') || queryLower.includes('team meet')) {
      return { type: 'virtual_meetgreet', query };
    }
    if (queryLower.includes('headset') || queryLower.includes('equipment') || queryLower.includes('vr setup')) {
      return { type: 'equipment_management', query };
    }
    if (queryLower.includes('progress') || queryLower.includes('tracking') || queryLower.includes('completion')) {
      return { type: 'progress_tracking', query };
    }
    if (queryLower.includes('accessibility') || queryLower.includes('inclusive') || queryLower.includes('accommodation')) {
      return { type: 'accessibility_features', query };
    }
    if (queryLower.includes('vr analytics') || queryLower.includes('engagement metrics')) {
      return { type: 'vr_analytics', query };
    }

    return { type: 'general_vr_onboarding', query };
  }

  private async generateVRResponse(query: string, intentAnalysis: any): Promise<string> {
    const prompt = `
As a VR onboarding AI agent, respond to this query: "${query}"

Intent: ${intentAnalysis.type}

Provide helpful information about:
1. VR onboarding best practices and benefits
2. Immersive experience design principles
3. Technical requirements and setup
4. Accessibility and inclusion in VR
5. Engagement metrics and ROI
6. VR technology trends and innovations

Focus on creating engaging, effective, and inclusive VR onboarding experiences.
`;

    const result = await this.model.invoke(prompt);
    let response = result.content.toString();

    // Add contextual VR tips
    switch (intentAnalysis.type) {
      case 'vr_experience_design':
        response += "\n\n**🎨 VR Experience Design Principles:**\n";
        response += "• Start with clear learning objectives\n";
        response += "• Use progressive difficulty levels\n";
        response += "• Include interactive elements and feedback\n";
        response += "• Design for comfort (avoid motion sickness)\n";
        response += "• Create memorable and engaging moments\n";
        response += "• Test with diverse user groups";
        break;

      case 'virtual_office_tour':
        response += "\n\n**🏢 Virtual Office Tour Best Practices:**\n";
        response += "• Create realistic 3D environments\n";
        response += "• Include interactive hotspots with information\n";
        response += "• Show different departments and their functions\n";
        response += "• Highlight company culture and values\n";
        response += "• Include virtual introductions to key people\n";
        response += "• Make it self-paced and repeatable";
        break;

      case 'accessibility_features':
        response += "\n\n**♿ VR Accessibility Guidelines:**\n";
        response += "• Provide alternative text for visual elements\n";
        response += "• Include subtitle options for audio\n";
        response += "• Offer seated and standing experiences\n";
        response += "• Design for users with different physical abilities\n";
        response += "• Provide comfort settings and breaks\n";
        response += "• Test with assistive technologies";
        break;

      case 'vr_analytics':
        response += "\n\n**📊 VR Engagement Metrics:**\n";
        response += "• Time spent in VR sessions\n";
        response += "• Completion rates by module\n";
        response += "• User interaction heatmaps\n";
        response += "• Learning objective achievement\n";
        response += "• User feedback and satisfaction scores\n";
        response += "• Technical performance metrics";
        break;
    }

    return response;
  }

  private async generateUIActions(intentAnalysis: any): Promise<any[]> {
    const actions = [];

    switch (intentAnalysis.type) {
      case 'vr_experience_design':
        actions.push(
          uiActionSystem.createNavigationAction('/vr-onboarding', 'Open VR Onboarding Dashboard'),
          {
            id: 'vr_experience_builder',
            type: 'modal_open',
            target: 'vr-experience-builder',
            modalType: 'vr-experience-builder',
            description: 'Launch VR experience builder'
          },
          uiActionSystem.createButtonClickAction('[data-action="preview-vr"]', 'Preview VR experience')
        );
        break;

      case 'virtual_office_tour':
        actions.push(
          {
            id: 'create_office_tour',
            type: 'modal_open',
            target: 'office-tour-creator',
            modalType: 'virtual-office-tour-creator',
            description: 'Create virtual office tour'
          },
          uiActionSystem.createButtonClickAction('[data-action="upload-3d-model"]', 'Upload 3D office model')
        );
        break;

      case 'interactive_training':
        actions.push(
          {
            id: 'vr_training_module_creator',
            type: 'modal_open',
            target: 'vr-training-creator',
            modalType: 'vr-training-module',
            description: 'Create VR training module'
          },
          uiActionSystem.createNavigationAction('/vr-onboarding', 'Access VR training library')
        );
        break;

      case 'equipment_management':
        actions.push(
          {
            id: 'vr_equipment_manager',
            type: 'modal_open',
            target: 'vr-equipment-modal',
            modalType: 'vr-equipment-management',
            description: 'Manage VR equipment inventory'
          },
          uiActionSystem.createButtonClickAction('[data-action="assign-headset"]', 'Assign VR headsets to employees')
        );
        break;

      case 'progress_tracking':
        actions.push(
          {
            id: 'vr_progress_dashboard',
            type: 'navigation',
            target: '/vr-onboarding',
            route: '/vr-onboarding',
            description: 'View VR progress dashboard',
            searchParams: { tab: 'progress' }
          },
          {
            id: 'export_vr_progress',
            type: 'data_export',
            target: 'vr-progress-report',
            exportType: 'pdf',
            dataSource: 'vr_progress_data',
            description: 'Export VR progress report'
          }
        );
        break;

      case 'vr_analytics':
        actions.push(
          {
            id: 'vr_analytics_dashboard',
            type: 'navigation',
            target: '/vr-onboarding',
            route: '/vr-onboarding',
            description: 'Open VR analytics dashboard',
            searchParams: { tab: 'analytics' }
          },
          {
            id: 'export_vr_analytics',
            type: 'data_export',
            target: 'vr-analytics-report',
            exportType: 'excel',
            dataSource: 'vr_analytics',
            description: 'Export VR engagement analytics'
          }
        );
        break;

      case 'accessibility_features':
        actions.push(
          {
            id: 'vr_accessibility_settings',
            type: 'modal_open',
            target: 'vr-accessibility-modal',
            modalType: 'vr-accessibility-settings',
            description: 'Configure VR accessibility features'
          }
        );
        break;

      default:
        actions.push(
          uiActionSystem.createNavigationAction('/vr-onboarding', 'Open VR Onboarding'),
          {
            id: 'vr_demo',
            type: 'button_click',
            target: 'vr-demo-btn',
            selector: '[data-action="start-vr-demo"]',
            description: 'Start VR onboarding demo',
            clientScript: 'document.querySelector("[data-action=\\"start-vr-demo\\"]")?.click()'
          }
        );
    }

    return actions;
  }

  getName(): string {
    return "VROnboardingAgent";
  }

  getDescription(): string {
    return "Manages virtual reality onboarding experiences including VR tours, interactive training, equipment management, and progress tracking. Can create immersive VR workflows and provide engaging onboarding experiences.";
  }
}