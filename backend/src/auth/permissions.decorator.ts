import { SetMetadata } from '@nestjs/common';
import type { Permission } from './rbac.js';

export const PERMISSIONS_KEY = 'axiora_permissions';
export const Permissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
