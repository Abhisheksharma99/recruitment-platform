import { Router } from "next/router";

export interface UIAction {
  id: string;
  type: 'navigation' | 'button_click' | 'form_fill' | 'modal_open' | 'filter_apply' | 'data_export' | 'bulk_action';
  target: string;
  description: string;
  parameters?: Record<string, any>;
  confirmation?: boolean;
  successMessage?: string;
  clientScript?: string; // JavaScript to execute on client
}

export interface NavigationAction extends UIAction {
  type: 'navigation';
  route: string;
  newTab?: boolean;
  searchParams?: Record<string, string>;
}

export interface ButtonClickAction extends UIAction {
  type: 'button_click';
  selector: string;
  waitFor?: string; // Element to wait for after click
}

export interface FormFillAction extends UIAction {
  type: 'form_fill';
  formData: Record<string, any>;
  submitAfter?: boolean;
}

export interface ModalAction extends UIAction {
  type: 'modal_open';
  modalType: string;
  data?: Record<string, any>;
}

export interface FilterAction extends UIAction {
  type: 'filter_apply';
  filters: Record<string, any>;
  clearPrevious?: boolean;
}

export interface DataExportAction extends UIAction {
  type: 'data_export';
  exportType: 'csv' | 'excel' | 'pdf' | 'json';
  dataSource: string;
  filters?: Record<string, any>;
}

export interface BulkAction extends UIAction {
  type: 'bulk_action';
  actionType: string;
  items: string[];
  parameters?: Record<string, any>;
}

export class UIActionSystem {
  private actions: Map<string, UIAction> = new Map();
  private router: any;

  constructor() {
    this.initializeStandardActions();
  }

  setRouter(router: any) {
    this.router = router;
  }

  private initializeStandardActions() {
    // Navigation Actions
    this.registerAction({
      id: 'navigate_candidates',
      type: 'navigation',
      target: '/candidates',
      route: '/candidates',
      description: 'Navigate to candidates page'
    } as NavigationAction);

    this.registerAction({
      id: 'navigate_jobs',
      type: 'navigation',
      target: '/jobs',
      route: '/jobs',
      description: 'Navigate to jobs page'
    } as NavigationAction);

    this.registerAction({
      id: 'navigate_admin_dashboard',
      type: 'navigation',
      target: '/dashboard/admin',
      route: '/dashboard/admin',
      description: 'Navigate to admin dashboard'
    } as NavigationAction);

    this.registerAction({
      id: 'navigate_hrm_employees',
      type: 'navigation',
      target: '/hrm/employees',
      route: '/hrm/employees',
      description: 'Navigate to employee management'
    } as NavigationAction);

    this.registerAction({
      id: 'navigate_analytics',
      type: 'navigation',
      target: '/admin/analytics',
      route: '/admin/analytics',
      description: 'Navigate to analytics dashboard'
    } as NavigationAction);

    this.registerAction({
      id: 'navigate_pipeline',
      type: 'navigation',
      target: '/recruiter/pipeline',
      route: '/recruiter/pipeline',
      description: 'Navigate to recruitment pipeline'
    } as NavigationAction);

    this.registerAction({
      id: 'navigate_tests',
      type: 'navigation',
      target: '/tests/assign',
      route: '/tests/assign',
      description: 'Navigate to test assignment'
    } as NavigationAction);

    this.registerAction({
      id: 'navigate_scheduling',
      type: 'navigation',
      target: '/scheduling/smart-scheduler',
      route: '/scheduling/smart-scheduler',
      description: 'Navigate to smart scheduler'
    } as NavigationAction);

    this.registerAction({
      id: 'navigate_wellbeing',
      type: 'navigation',
      target: '/wellbeing/pulse',
      route: '/wellbeing/pulse',
      description: 'Navigate to employee wellbeing'
    } as NavigationAction);

    this.registerAction({
      id: 'navigate_ai_tools',
      type: 'navigation',
      target: '/ai-agent',
      route: '/ai-agent',
      description: 'Navigate to AI tools'
    } as NavigationAction);

    // Button Click Actions
    this.registerAction({
      id: 'add_candidate',
      type: 'button_click',
      target: 'add-candidate-btn',
      selector: '[data-action="add-candidate"]',
      description: 'Click add candidate button',
      clientScript: 'document.querySelector("[data-action=\\"add-candidate\\"]")?.click()'
    } as ButtonClickAction);

    this.registerAction({
      id: 'create_job',
      type: 'button_click',
      target: 'create-job-btn',
      selector: '[data-action="create-job"]',
      description: 'Click create job button',
      clientScript: 'document.querySelector("[data-action=\\"create-job\\"]")?.click()'
    } as ButtonClickAction);

    this.registerAction({
      id: 'export_candidates',
      type: 'button_click',
      target: 'export-candidates-btn',
      selector: '[data-action="export-candidates"]',
      description: 'Click export candidates button',
      clientScript: 'document.querySelector("[data-action=\\"export-candidates\\"]")?.click()'
    } as ButtonClickAction);

    // Modal Actions
    this.registerAction({
      id: 'open_candidate_details',
      type: 'modal_open',
      target: 'candidate-details-modal',
      modalType: 'candidate-details',
      description: 'Open candidate details modal'
    } as ModalAction);

    this.registerAction({
      id: 'open_job_form',
      type: 'modal_open',
      target: 'job-form-modal',
      modalType: 'job-form',
      description: 'Open job creation form'
    } as ModalAction);

    // Filter Actions
    this.registerAction({
      id: 'filter_candidates_by_skills',
      type: 'filter_apply',
      target: 'candidates-filter',
      description: 'Apply skills filter to candidates',
      filters: {}
    } as FilterAction);

    // Data Export Actions
    this.registerAction({
      id: 'export_candidates_csv',
      type: 'data_export',
      target: 'candidates-export',
      exportType: 'csv',
      dataSource: 'candidates',
      description: 'Export candidates to CSV'
    } as DataExportAction);

    // Bulk Actions
    this.registerAction({
      id: 'bulk_assign_test',
      type: 'bulk_action',
      target: 'candidates-bulk',
      actionType: 'assign_test',
      items: [],
      description: 'Assign test to multiple candidates'
    } as BulkAction);
  }

  registerAction(action: UIAction) {
    this.actions.set(action.id, action);
  }

  getAction(id: string): UIAction | undefined {
    return this.actions.get(id);
  }

  getAllActions(): UIAction[] {
    return Array.from(this.actions.values());
  }

  getActionsByType(type: UIAction['type']): UIAction[] {
    return Array.from(this.actions.values()).filter(action => action.type === type);
  }

  async executeAction(actionId: string, parameters?: Record<string, any>): Promise<{ success: boolean; message: string; data?: any }> {
    const action = this.getAction(actionId);
    if (!action) {
      return { success: false, message: `Action ${actionId} not found` };
    }

    try {
      switch (action.type) {
        case 'navigation':
          return await this.executeNavigation(action as NavigationAction, parameters);
        case 'button_click':
          return await this.executeButtonClick(action as ButtonClickAction, parameters);
        case 'form_fill':
          return await this.executeFormFill(action as FormFillAction, parameters);
        case 'modal_open':
          return await this.executeModal(action as ModalAction, parameters);
        case 'filter_apply':
          return await this.executeFilter(action as FilterAction, parameters);
        case 'data_export':
          return await this.executeDataExport(action as DataExportAction, parameters);
        case 'bulk_action':
          return await this.executeBulkAction(action as BulkAction, parameters);
        default:
          return { success: false, message: `Unknown action type: ${action.type}` };
      }
    } catch (error) {
      return {
        success: false,
        message: `Failed to execute action: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private async executeNavigation(action: NavigationAction, parameters?: Record<string, any>): Promise<{ success: boolean; message: string; data?: any }> {
    if (!this.router) {
      return {
        success: true,
        message: `Navigate to ${action.route}`,
        data: {
          type: 'NAVIGATION',
          route: action.route,
          searchParams: action.searchParams || parameters?.searchParams,
          newTab: action.newTab || parameters?.newTab
        }
      };
    }

    try {
      const url = new URL(action.route, window.location.origin);
      if (action.searchParams || parameters?.searchParams) {
        const searchParams = { ...action.searchParams, ...parameters?.searchParams };
        Object.entries(searchParams).forEach(([key, value]) => {
          url.searchParams.set(key, String(value));
        });
      }

      if (action.newTab || parameters?.newTab) {
        window.open(url.toString(), '_blank');
      } else {
        await this.router.push(url.pathname + url.search);
      }

      return {
        success: true,
        message: action.successMessage || `Navigated to ${action.route}`,
        data: { type: 'NAVIGATION', route: action.route }
      };
    } catch (error) {
      return { success: false, message: `Navigation failed: ${error instanceof Error ? error.message : 'Unknown error'}` };
    }
  }

  private async executeButtonClick(action: ButtonClickAction, parameters?: Record<string, any>): Promise<{ success: boolean; message: string; data?: any }> {
    return {
      success: true,
      message: action.successMessage || `Click ${action.target}`,
      data: {
        type: 'BUTTON_CLICK',
        selector: action.selector,
        script: action.clientScript,
        waitFor: action.waitFor
      }
    };
  }

  private async executeFormFill(action: FormFillAction, parameters?: Record<string, any>): Promise<{ success: boolean; message: string; data?: any }> {
    const formData = { ...action.formData, ...parameters };

    return {
      success: true,
      message: action.successMessage || `Fill form with data`,
      data: {
        type: 'FORM_FILL',
        formData,
        submitAfter: action.submitAfter || parameters?.submitAfter
      }
    };
  }

  private async executeModal(action: ModalAction, parameters?: Record<string, any>): Promise<{ success: boolean; message: string; data?: any }> {
    const modalData = { ...action.data, ...parameters };

    return {
      success: true,
      message: action.successMessage || `Open ${action.modalType} modal`,
      data: {
        type: 'MODAL_OPEN',
        modalType: action.modalType,
        data: modalData
      }
    };
  }

  private async executeFilter(action: FilterAction, parameters?: Record<string, any>): Promise<{ success: boolean; message: string; data?: any }> {
    const filters = { ...action.filters, ...parameters };

    return {
      success: true,
      message: action.successMessage || `Apply filters`,
      data: {
        type: 'FILTER_APPLY',
        filters,
        clearPrevious: action.clearPrevious
      }
    };
  }

  private async executeDataExport(action: DataExportAction, parameters?: Record<string, any>): Promise<{ success: boolean; message: string; data?: any }> {
    const exportFilters = { ...action.filters, ...parameters?.filters };

    return {
      success: true,
      message: action.successMessage || `Export ${action.dataSource} as ${action.exportType}`,
      data: {
        type: 'DATA_EXPORT',
        exportType: action.exportType,
        dataSource: action.dataSource,
        filters: exportFilters
      }
    };
  }

  private async executeBulkAction(action: BulkAction, parameters?: Record<string, any>): Promise<{ success: boolean; message: string; data?: any }> {
    const items = parameters?.items || action.items;
    const actionParams = { ...action.parameters, ...parameters?.parameters };

    return {
      success: true,
      message: action.successMessage || `Execute ${action.actionType} on ${items.length} items`,
      data: {
        type: 'BULK_ACTION',
        actionType: action.actionType,
        items,
        parameters: actionParams
      }
    };
  }

  // Helper methods for common actions
  createNavigationAction(route: string, description?: string): NavigationAction {
    return {
      id: `navigate_${route.replace(/[^a-zA-Z0-9]/g, '_')}`,
      type: 'navigation',
      target: route,
      route,
      description: description || `Navigate to ${route}`
    };
  }

  createButtonClickAction(selector: string, description: string): ButtonClickAction {
    return {
      id: `click_${selector.replace(/[^a-zA-Z0-9]/g, '_')}`,
      type: 'button_click',
      target: selector,
      selector,
      description,
      clientScript: `document.querySelector("${selector}")?.click()`
    };
  }

  createFilterAction(filters: Record<string, any>, description: string): FilterAction {
    return {
      id: `filter_${Object.keys(filters).join('_')}`,
      type: 'filter_apply',
      target: 'data-filter',
      description,
      filters
    };
  }

  createActionWithData(actionType: string, data: any): UIAction {
    const actionId = `${actionType}_${Date.now()}`;

    switch (actionType) {
      case 'autofill_company_form':
        return {
          id: actionId,
          type: 'form_fill',
          target: 'company-form',
          description: data.description || 'Auto-fill company form',
          parameters: data
        };
      case 'navigation':
        return {
          id: actionId,
          type: 'navigation',
          target: data.route,
          description: data.description || `Navigate to ${data.route}`,
          parameters: data
        };
      case 'modal_open':
        return {
          id: actionId,
          type: 'modal_open',
          target: data.modalType || 'generic-modal',
          description: data.description || 'Open modal',
          parameters: data
        };
      default:
        return {
          id: actionId,
          type: 'button_click',
          target: actionType,
          description: data.description || `Execute ${actionType}`,
          parameters: data
        };
    }
  }
}

export const uiActionSystem = new UIActionSystem();