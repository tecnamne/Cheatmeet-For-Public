import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import type { NextAuthConfig } from "next-auth";
import { secureFetch } from "./secureFetch";

// Расширяем типы NextAuth для accessToken
declare module "next-auth" {
  interface Session {
    accessToken?: string;
  }
  interface User {
    accessToken?: string;
  }
  interface JWT {
    accessToken?: string;
  }
}

const authConfig: NextAuthConfig = {
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          console.log("Missing credentials");
          return null;
        }

        const email = credentials.email as string;
        const password = credentials.password as string;

        try {
          console.log("Attempting to authorize with credentials:", { email });
          const formData = new FormData();
          formData.append("username", email);
          formData.append("password", password);
          const response = await secureFetch(
            "https://interview-copilot.example.com/api/backend/auth/login",
            {
              method: "POST",
              body: formData,
            },
          );
          console.log("Backend response status:", response.status);
          if (!response.ok) {
            const errorText = await response.text();
            console.error("Backend auth error:", response.status, errorText);
            return null;
          }
          const data = await response.json();
          console.log("Backend auth success:", data);
          if (data.access_token) {
            return {
              id: data.user_id || email,
              email: email,
              name: data.name || email,
              accessToken: data.access_token,
            };
          }
          return null;
        } catch (error) {
          console.error("Auth error:", error);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.accessToken) {
        token.accessToken = user.accessToken;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.accessToken && typeof token.accessToken === "string") {
        session.accessToken = token.accessToken;
      }
      return session;
    },
    async redirect({ url, baseUrl }: { url: string; baseUrl: string }) {
      const timestamp = new Date().toISOString();
      process.stdout.write(
        `${timestamp}: NextAuth Redirect callback: { url: '${url}', baseUrl: '${baseUrl}' }\n`,
      );
      if (url.startsWith("/")) {
        if (url === "/" || url.startsWith("/auth/")) {
          return `${baseUrl}/dashboard`;
        }
        return `${baseUrl}${url}`;
      } else if (new URL(url).origin === baseUrl) {
        const urlPath = new URL(url).pathname;
        if (urlPath === "/" || urlPath.startsWith("/auth/")) {
          return `${baseUrl}/dashboard`;
        }
        return url;
      }
      return `${baseUrl}/dashboard`;
    },
  },
  pages: {
    signIn: "/login",
    error: "/auth/error",
  },
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  jwt: { maxAge: 30 * 24 * 60 * 60 },
  secret: process.env.NEXTAUTH_SECRET,
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
