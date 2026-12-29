"use client";

import { m } from "motion/react";
import Link from "next/link";
import { NotebookIllustration } from "@/components/illustrations/blue-shelf-illustrations";
import { StudentRegisterForm } from "@/features/auth/components/student-register-form";
import { TeacherRegisterForm } from "@/features/auth/components/teacher-register-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { motionTokens } from "@/lib/motion";

export default function RegisterPage() {
  return (
    <div className="mx-auto flex w-full max-w-[520px] flex-col gap-4">
      <Card className="shadow-[var(--shadow-elevated)]">
        <CardHeader className="flex-row items-center gap-4 px-6 pb-5 pt-6 sm:px-7 sm:pt-7">
          <NotebookIllustration className="w-[68px] shrink-0" />
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle>Create your NoteKoi account</CardTitle>
            <CardDescription className="text-sm">
              Students join a college, department and session. Teachers join the departments they teach and are verified
              by the college Sub Admin.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="px-6 pb-6 sm:px-7 sm:pb-7">
          <Tabs defaultValue="STUDENT">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="STUDENT">Student</TabsTrigger>
              <TabsTrigger value="TEACHER">Teacher</TabsTrigger>
            </TabsList>
            <TabsContent value="STUDENT">
              <m.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={motionTokens.spring.indicator}
              >
                <StudentRegisterForm />
              </m.div>
            </TabsContent>
            <TabsContent value="TEACHER">
              <m.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={motionTokens.spring.indicator}
              >
                <TeacherRegisterForm />
              </m.div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}
