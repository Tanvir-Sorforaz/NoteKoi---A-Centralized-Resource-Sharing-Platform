"use client";

import { m } from "motion/react";
import { useState } from "react";
import { PageHeader } from "@/components/page-header";
import { RequireRole } from "@/components/require-role";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RoleManagement } from "@/features/users/components/role-management";
import { StudentDirectory } from "@/features/users/components/student-directory";
import { TeacherDirectory } from "@/features/users/components/teacher-directory";
import { motionTokens } from "@/lib/motion";

export default function AdminRolesPage() {
  const [activeTab, setActiveTab] = useState("assignments");
  const activeTabIndex = activeTab === "students" ? 1 : activeTab === "teachers" ? 2 : 0;

  return (
    <RequireRole roles={["SUB_ADMIN"]}>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Roles"
          description="Appoint a batch representative, then review role assignments across your college."
        />
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList
            aria-label="Role management views"
            className="relative grid h-12 w-full max-w-[520px] grid-cols-3 rounded-full border border-[var(--border-c)] bg-[var(--panel-alt)] p-1 text-[var(--text-2)]"
          >
            <m.span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 left-1 z-0 w-[calc(33.333333%-0.166667rem)] rounded-full bg-[var(--panel)] shadow-sm motion-reduce:hidden"
              initial={false}
              animate={{ x: `${activeTabIndex * 100}%` }}
              transition={motionTokens.spring.indicator}
            />
            <TabsTrigger
              value="assignments"
              className="relative z-10 h-full rounded-full bg-transparent px-2 text-[13px] font-semibold data-[state=active]:bg-transparent data-[state=active]:text-[var(--ink)] data-[state=active]:shadow-none motion-reduce:data-[state=active]:bg-[var(--panel)] motion-reduce:data-[state=active]:shadow-sm sm:text-sm"
            >
              Assignments
            </TabsTrigger>
            <TabsTrigger
              value="students"
              className="relative z-10 h-full rounded-full bg-transparent px-2 text-[13px] font-semibold data-[state=active]:bg-transparent data-[state=active]:text-[var(--ink)] data-[state=active]:shadow-none motion-reduce:data-[state=active]:bg-[var(--panel)] motion-reduce:data-[state=active]:shadow-sm sm:text-sm"
            >
              Students
            </TabsTrigger>
            <TabsTrigger
              value="teachers"
              className="relative z-10 h-full rounded-full bg-transparent px-2 text-[13px] font-semibold data-[state=active]:bg-transparent data-[state=active]:text-[var(--ink)] data-[state=active]:shadow-none motion-reduce:data-[state=active]:bg-[var(--panel)] motion-reduce:data-[state=active]:shadow-sm sm:text-sm"
            >
              Teachers
            </TabsTrigger>
          </TabsList>
          <TabsContent value="assignments">
            <m.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={motionTokens.spring.indicator}
            >
              <RoleManagement />
            </m.div>
          </TabsContent>
          <TabsContent value="students">
            <m.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={motionTokens.spring.indicator}
            >
              <StudentDirectory />
            </m.div>
          </TabsContent>
          <TabsContent value="teachers">
            <m.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={motionTokens.spring.indicator}
            >
              <TeacherDirectory />
            </m.div>
          </TabsContent>
        </Tabs>
      </div>
    </RequireRole>
  );
}
