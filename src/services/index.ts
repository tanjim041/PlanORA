import { ITaskRepository } from "./contracts/task-repository";
import { IAuthService } from "./contracts/auth-service";
import { mockTaskRepository } from "./mock/mock-task-repository";
import { mockAuthService } from "./mock/mock-auth-service";
import { SupabaseTaskRepository } from "./supabase/supabase-task-repository";
import { SupabaseAuthService, supabaseAuthService } from "./supabase/supabase-auth-service";
import { supabaseBrowserClient } from "./supabase/client";

/**
 * Service Factory
 * Decouples demo mode from production Supabase mode.
 */
export function getTaskRepository(isDemo: boolean = true): ITaskRepository {
  if (isDemo) {
    return mockTaskRepository;
  }
  return new SupabaseTaskRepository(supabaseBrowserClient);
}

export function getAuthService(isMock: boolean = false): IAuthService {
  if (isMock) {
    return mockAuthService;
  }
  return supabaseAuthService;
}

export { 
  mockTaskRepository, 
  mockAuthService, 
  SupabaseTaskRepository, 
  SupabaseAuthService, 
  supabaseAuthService 
};

