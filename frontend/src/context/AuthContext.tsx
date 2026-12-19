"use client";

import {
    createContext,
    useContext,
    useEffect,
    ReactNode,
} from "react";

import { useAuthStore } from "../store/authStore";
import { configureNeonTokenProvider } from "@/lib/api";
import { authClient } from "@/lib/auth/client";
import { provisionPendingNeonProfile } from "@/services/auth.service";

interface AuthContextType {
    loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
    loading: true,
});

async function loadNeonProfile(
    sessionUser: { id: string; email?: string | null; image?: string | null },
) {
    try {
        await provisionPendingNeonProfile(sessionUser.email);
        await useAuthStore.getState().loadUser(`neon:${sessionUser.id}`);
    } catch (error) {
        useAuthStore.getState().markUnavailable(
            error instanceof Error
                ? error.message
                : "Your Qubira profile could not be initialized. Please try again.",
        );
        return;
    }

    const currentUser = useAuthStore.getState().user;
    if (sessionUser.image && currentUser && !currentUser.avatar_url) {
        useAuthStore.getState().updateUserPartial({ avatar_url: sessionUser.image });
    }
}

export function AuthProvider({

    children,

}:{

    children: ReactNode;

}) {
    const { data: session, isPending, error } = authClient.useSession();
    const loading = useAuthStore((state) => state.loading);
    const loadUser = useAuthStore((state) => state.loadUser);
    const restoreCachedUser = useAuthStore((state) => state.restoreCachedUser);

    useEffect(() => {
        configureNeonTokenProvider(async () => {
            // Bypass the cached session response because it omits Neon Auth's access-token header.
            const sessionResult = await authClient.getSession({
                query: { disableCookieCache: true },
                fetchOptions: { headers: { "X-Force-Fetch": "true" } },
            });
            if (sessionResult.error) {
                throw new Error(sessionResult.error.message);
            }
            const session = sessionResult.data?.session;
            if (!session) {
                return null;
            }
            if (typeof session.token !== "string" || session.token.split(".").length !== 3) {
                throw new Error("Neon Auth session did not provide an API access token.");
            }
            return session.token;
        });

        return () => configureNeonTokenProvider(null);
    }, []);

    useEffect(() => {
        restoreCachedUser();
    }, [restoreCachedUser]);

    useEffect(() => {
        if (isPending) {
            useAuthStore.setState({ loading: true, status: "loading" });
            return;
        }

        if (error) {
            useAuthStore.getState().markUnavailable(
                "Authentication could not be initialized. Check your connection and try again.",
            );
            return;
        }

        if (session?.user) {
            void loadNeonProfile(session.user);
        } else if (typeof window !== "undefined" && localStorage.getItem("access_token")) {
            // A legacy Qubira JWT is a valid application session even when
            // Neon Auth has no browser session (for example, platform admins
            // bootstrapped through the backend).
            void loadUser("legacy");
        } else {
            useAuthStore.getState().clearSession();
        }
    }, [error, isPending, loadUser, session?.user?.id]);

    useEffect(() => {
        const invalidate = () => {
            void authClient.getSession().then(({ data, error: sessionError }) => {
                if (sessionError) {
                    useAuthStore.getState().markUnavailable(
                        "Authentication could not be initialized. Check your connection and try again.",
                    );
                } else if (data?.user) {
                    void loadNeonProfile(data.user);
                } else {
                    useAuthStore.getState().clearSession(
                        "Your session has expired. Please sign in again.",
                    );
                }
            }).catch(() => {
                useAuthStore.getState().markUnavailable(
                    "Authentication could not be initialized. Check your connection and try again.",
                );
            });
        };
        window.addEventListener("skillbattle:retry-auth", invalidate);
        window.addEventListener("skillbattle:session-invalid", invalidate);
        return () => {
            window.removeEventListener("skillbattle:retry-auth", invalidate);
            window.removeEventListener("skillbattle:session-invalid", invalidate);
        };
    }, [loadUser]);

    return (

        <AuthContext.Provider
            value={{
                loading,
            }}
        >

            {children}

        </AuthContext.Provider>

    );

}

export function useAuthContext() {

    return useContext(AuthContext);

}
