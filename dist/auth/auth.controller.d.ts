import { AuthService } from './auth.service';
import type { Response } from 'express';
import type { Request } from 'express';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    register(body: {
        name?: string;
        email: string;
        password: string;
    }, res: Response): Promise<{
        ok: boolean;
    }>;
    logIn(body: {
        email: string;
        password: string;
    }, res: Response): Promise<{
        ok: boolean;
    }>;
    me(req: Request): Promise<{
        id: string;
        name: string | null;
        email: string;
        role: import("../generated/prisma/enums").Role;
        createdAt: Date;
        updatedAt: Date;
    }>;
    logout(res: Response): {
        ok: boolean;
    };
}
