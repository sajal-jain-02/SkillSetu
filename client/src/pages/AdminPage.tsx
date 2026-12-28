import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminOverviewTab } from "@/components/admin/AdminOverviewTab";
import { AdminModerationTab } from "@/components/admin/AdminModerationTab";
import { AdminCurriculumTab } from "@/components/admin/AdminCurriculumTab";
import { AdminResourcesTab } from "@/components/admin/AdminResourcesTab";
import { AdminUsersTab } from "@/components/admin/AdminUsersTab";

export function AdminPage() {
  const [activeTab, setActiveTab] = useState("overview");
  const [refreshSignal, setRefreshSignal] = useState(0);

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            Admin Intelligence Portal
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Platform telemetry, question moderation, AI pool generation,
            curriculum aliases, and remedial resources.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRefreshSignal((n) => n + 1)}
          className="self-start sm:self-auto shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Data
        </Button>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview &amp; Heatmap</TabsTrigger>
          <TabsTrigger value="moderation">Moderation &amp; AI Gen</TabsTrigger>
          <TabsTrigger value="curriculum">Curriculum</TabsTrigger>
          <TabsTrigger value="resources">Notes &amp; Videos</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <AdminOverviewTab refreshSignal={refreshSignal} />
        </TabsContent>

        <TabsContent value="moderation">
          <AdminModerationTab refreshSignal={refreshSignal} />
        </TabsContent>

        <TabsContent value="curriculum">
          <AdminCurriculumTab refreshSignal={refreshSignal} />
        </TabsContent>

        <TabsContent value="resources">
          <AdminResourcesTab refreshSignal={refreshSignal} />
        </TabsContent>

        <TabsContent value="users">
          <AdminUsersTab refreshSignal={refreshSignal} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
