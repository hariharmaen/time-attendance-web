import { apiRequest } from '../../lib/api/client';
import { authorizationHeader, type AuthSession } from '../auth/auth';

export interface Assignment {
  id: number;
  employee_id: number;
  employee_code: string;
  employee_name: string;
  device_id: number;
  device_code: string;
  device_name: string;
  level_id: number | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
}
export interface AssignInput {
  device_id: number;
  level_id: number;
  selection: 'all' | 'selected';
  employee_ids: number[];
  effective_from: string;
  effective_to: string | null;
}
export interface Preview {
  device_id: number;
  level_id: number;
  selected_count: number;
  conflict_count: number;
  conflicts: Array<{ employee_code: string; employee_name: string }>;
  can_apply: boolean;
}
export interface ListParams {device_id?: number;level_id?: number;employee_code?: string;active_on?: string}
export const employeeDevicesApi = {
  async list(session:AuthSession,page:number,filters:ListParams,signal?:AbortSignal){
    const query=new URLSearchParams({page:String(page),limit:'20'});
    if(filters.device_id)query.set('device_id',String(filters.device_id));
    if(filters.level_id)query.set('level_id',String(filters.level_id));
    if(filters.employee_code)query.set('employee_code',filters.employee_code);
    if(filters.active_on)query.set('active_on',filters.active_on);
    return apiRequest<{data:Assignment[];meta:{page:number;limit:number;total:number}}>(
      '/api/v1/employee-devices',{headers:authorizationHeader(session),query,signal});
  },
  async preview(session:AuthSession,body:AssignInput){
    const v=await apiRequest<{data:Preview}>('/api/v1/employee-devices/preview',
      {method:'POST',headers:authorizationHeader(session),body});
    return v.data;
  },
  async apply(session:AuthSession,body:AssignInput){
    const v=await apiRequest<{data:{assigned_count:number}}>('/api/v1/employee-devices/apply',
      {method:'POST',headers:authorizationHeader(session),body});
    return v.data;
  },
};
