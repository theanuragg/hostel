"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/field";
import { fetchJson } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const schema = useMemo(
    () =>
      z
        .object({
          email: z.string().email("Enter a valid email"),
          password: z.string().min(6, "Password must be at least 6 characters"),
          name: z.string().optional(),
        })
        .superRefine((val, ctx) => {
          if (mode === "register" && (!val.name || val.name.trim().length < 2)) {
            ctx.addIssue({
              code: "custom",
              message: "Name is required",
              path: ["name"],
            });
          }
        }),
    [mode],
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      password: "",
      name: "",
    },
    mode: "onTouched",
  });

  const onSubmit = handleSubmit(async (values) => {
    const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
    await fetchJson(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        mode === "login"
          ? { email: values.email, password: values.password }
          : values,
      ),
    });

    toast.success(mode === "login" ? "Welcome back" : "Account created");
    router.push("/");
    router.refresh();
  });

  return (
    <main className="mx-auto flex min-h-[calc(100vh-6rem)] max-w-md items-center">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>{mode === "login" ? "Sign in" : "Create account"}</CardTitle>
          <CardDescription>
            Use email + password. You’ll be created as a student user.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            {mode === "register" ? (
              <div>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  autoComplete="name"
                  invalid={Boolean(errors.name)}
                  {...register("name")}
                />
                {errors.name?.message ? <FieldError>{String(errors.name.message)}</FieldError> : null}
              </div>
            ) : null}

            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                invalid={Boolean(errors.email)}
                {...register("email")}
              />
              {errors.email?.message ? <FieldError>{String(errors.email.message)}</FieldError> : null}
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                invalid={Boolean(errors.password)}
                {...register("password")}
              />
              {errors.password?.message ? (
                <FieldError>{String(errors.password.message)}</FieldError>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting
                ? "Please wait…"
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
            </Button>
          </form>

          <div className="mt-4">
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                setMode((m) => (m === "login" ? "register" : "login"));
                reset();
              }}
            >
              {mode === "login"
                ? "Need an account? Register"
                : "Already have an account? Sign in"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

