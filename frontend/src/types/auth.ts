export interface User {

    id: string;
    username?: string;

    full_name: string;

    email: string;

    avatar?: string | null;

    avatar_url?: string | null;

    role: string;
    account_type?: "STUDENT" | "COLLEGE" | "COMPANY";
    requested_role?: string | null;
    resolved_role?: "student" | "college" | "company" | "admin" | null;
    onboarding_completed?: boolean;
    status?: string;
    is_verified: boolean;
    is_superuser?: boolean;
    level?: number;

}


export interface LoginRequest {

    email: string;

    password: string;
    role?: string;

    two_factor_code?: string;

}

export interface RegisterRequest {

    username: string;

    full_name: string;

    email: string;

    password: string;

    avatar_url?: string | null;
    account_type?: "STUDENT" | "COLLEGE" | "COMPANY";

}

export interface LoginResponse {

    user: User;

    tokens: {

        access_token: string;

        refresh_token: string;

        expires_in: number;

    };

}

export interface RefreshResponse {

    access_token: string;

    refresh_token: string;

    expires_in: number;

}
