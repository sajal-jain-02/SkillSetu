import { useEffect, useState } from "react";
import { AlertCircle, Check, Loader2, Plus, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import {
  addSkillAlias,
  createAdminSkill,
  createAdminTopic,
  fetchAdminCurriculum,
  removeSkillAlias,
  updateAdminSkill,
  updateAdminTopic,
  type AdminSkillDto,
  type AdminTopicDto,
} from "@/lib/admin.api";
import type { SkillLevel } from "@/lib/report.api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AdminCurriculumTabProps {
  refreshSignal?: number;
}

export function AdminCurriculumTab({
  refreshSignal = 0,
}: AdminCurriculumTabProps) {
  const { session } = useAuth();
  const token = session?.access_token;

  const [loading, setLoading] = useState(true);
  const [skills, setSkills] = useState<AdminSkillDto[]>([]);
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [localReload, setLocalReload] = useState(0);

  // Create Skill form
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillCategory, setNewSkillCategory] = useState("");
  const [newSkillAliases, setNewSkillAliases] = useState("");
  const [creatingSkill, setCreatingSkill] = useState(false);

  // Edit Selected Skill
  const [editSkillName, setEditSkillName] = useState("");
  const [editSkillCategory, setEditSkillCategory] = useState("");
  const [savingSkill, setSavingSkill] = useState(false);

  // Alias manager
  const [aliasInput, setAliasInput] = useState("");
  const [aliasBusy, setAliasBusy] = useState(false);
  const [aliasError, setAliasError] = useState<string | null>(null);

  // Create Topic
  const [newTopicName, setNewTopicName] = useState("");
  const [newTopicLevel, setNewTopicLevel] = useState<SkillLevel>("BEGINNER");
  const [newTopicApproved, setNewTopicApproved] = useState(true);
  const [creatingTopic, setCreatingTopic] = useState(false);

  // Inline Topic Edit
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [editTopicName, setEditTopicName] = useState("");
  const [editTopicLevel, setEditTopicLevel] = useState<SkillLevel>("BEGINNER");
  const [savingTopicId, setSavingTopicId] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    fetchAdminCurriculum(token)
      .then((list) => {
        if (!active) return;
        setSkills(list);
        setSelectedSkillId((prev) => {
          if (prev && list.some((s) => s.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error ? err.message : "Failed to load curriculum."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, refreshSignal, localReload]);

  const selectedSkill =
    skills.find((s) => s.id === selectedSkillId) ?? skills[0] ?? null;

  useEffect(() => {
    if (selectedSkill) {
      setEditSkillName(selectedSkill.name);
      setEditSkillCategory(selectedSkill.category);
      setAliasInput("");
      setAliasError(null);
      setEditingTopicId(null);
    }
  }, [selectedSkill?.id, selectedSkill?.name, selectedSkill?.category]);

  async function handleCreateSkill(e: React.FormEvent) {
    e.preventDefault();
    if (!token || creatingSkill) return;
    const name = newSkillName.trim();
    const category = newSkillCategory.trim();
    if (!name || !category) {
      setErrorMessage("Skill name and category cannot be empty.");
      return;
    }

    const aliases = newSkillAliases
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean);

    setCreatingSkill(true);
    setErrorMessage(null);
    try {
      const created = await createAdminSkill(token, {
        name,
        category,
        aliases: aliases.length > 0 ? aliases : undefined,
      });
      setNewSkillName("");
      setNewSkillCategory("");
      setNewSkillAliases("");
      setSelectedSkillId(created.id);
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to create skill."
      );
    } finally {
      setCreatingSkill(false);
    }
  }

  async function handleUpdateSkill(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !selectedSkill || savingSkill) return;
    const name = editSkillName.trim();
    const category = editSkillCategory.trim();
    if (!name || !category) {
      setErrorMessage("Skill name and category cannot be empty.");
      return;
    }

    setSavingSkill(true);
    setErrorMessage(null);
    try {
      await updateAdminSkill(token, selectedSkill.id, { name, category });
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update skill."
      );
    } finally {
      setSavingSkill(false);
    }
  }

  async function handleAddAlias(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !selectedSkill || aliasBusy) return;
    const trimmed = aliasInput.trim();
    if (!trimmed) {
      setAliasError("Alias cannot be empty.");
      return;
    }

    setAliasBusy(true);
    setAliasError(null);
    try {
      await addSkillAlias(token, selectedSkill.id, trimmed);
      setAliasInput("");
      setLocalReload((n) => n + 1);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setAliasError(err.message);
      } else {
        setAliasError(
          err instanceof Error ? err.message : "Failed to add alias."
        );
      }
    } finally {
      setAliasBusy(false);
    }
  }

  async function handleRemoveAlias(alias: string) {
    if (!token || !selectedSkill || aliasBusy) return;
    setAliasBusy(true);
    setAliasError(null);
    try {
      await removeSkillAlias(token, selectedSkill.id, alias);
      setLocalReload((n) => n + 1);
    } catch (err) {
      setAliasError(
        err instanceof Error ? err.message : "Failed to remove alias."
      );
    } finally {
      setAliasBusy(false);
    }
  }

  async function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !selectedSkill || creatingTopic) return;
    const name = newTopicName.trim();
    if (!name) {
      setErrorMessage("Topic name cannot be empty.");
      return;
    }

    setCreatingTopic(true);
    setErrorMessage(null);
    try {
      await createAdminTopic(token, {
        skillId: selectedSkill.id,
        name,
        level: newTopicLevel,
        approved: newTopicApproved,
      });
      setNewTopicName("");
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to create topic."
      );
    } finally {
      setCreatingTopic(false);
    }
  }

  async function handleToggleTopicApproved(topic: AdminTopicDto) {
    if (!token || savingTopicId) return;
    setSavingTopicId(topic.id);
    setErrorMessage(null);
    try {
      await updateAdminTopic(token, topic.id, { approved: !topic.approved });
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update topic."
      );
    } finally {
      setSavingTopicId(null);
    }
  }

  async function handleSaveTopicEdit(topicId: string) {
    if (!token || savingTopicId) return;
    const name = editTopicName.trim();
    if (!name) {
      setErrorMessage("Topic name cannot be empty.");
      return;
    }

    setSavingTopicId(topicId);
    setErrorMessage(null);
    try {
      await updateAdminTopic(token, topicId, {
        name,
        level: editTopicLevel,
      });
      setEditingTopicId(null);
      setLocalReload((n) => n + 1);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update topic."
      );
    } finally {
      setSavingTopicId(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-zinc-950/70 p-12 flex items-center justify-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
        <span>Loading curriculum...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMessage && (
        <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Skill List + Create Skill */}
        <div className="lg:col-span-4 space-y-4">
          <section className="rounded-xl border border-border bg-zinc-950/80 p-4 space-y-3">
            <h2 className="text-sm font-semibold text-foreground">
              Skills ({skills.length})
            </h2>
            <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
              {skills.map((skill) => {
                const isSelected = selectedSkill?.id === skill.id;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => setSelectedSkillId(skill.id)}
                    className={cn(
                      "w-full rounded-lg border px-3 py-2.5 text-left transition-colors flex items-center justify-between gap-2",
                      isSelected
                        ? "border-emerald-500/50 bg-emerald-500/10 text-foreground"
                        : "border-border bg-zinc-900/40 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-foreground truncate">
                        {skill.name}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {skill.category}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                      {skill.topics.length}t / {skill.aliases.length}a
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-zinc-950/80 p-4 space-y-3">
            <h3 className="text-xs font-medium text-muted-foreground">
              Create New Skill
            </h3>
            <form
              onSubmit={(e) => void handleCreateSkill(e)}
              className="space-y-2.5"
            >
              <input
                type="text"
                aria-label="New skill name"
                required
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="Skill name (e.g. Kubernetes)"
                className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
              />
              <input
                type="text"
                aria-label="New skill category"
                required
                value={newSkillCategory}
                onChange={(e) => setNewSkillCategory(e.target.value)}
                placeholder="Category (e.g. DevOps)"
                className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
              />
              <input
                type="text"
                aria-label="New skill aliases"
                value={newSkillAliases}
                onChange={(e) => setNewSkillAliases(e.target.value)}
                placeholder="Aliases (comma-separated, optional)"
                className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
              />
              <Button
                type="submit"
                size="sm"
                disabled={creatingSkill}
                className="w-full"
              >
                <Plus className="h-3.5 w-3.5" />
                {creatingSkill ? "Creating..." : "Add Skill"}
              </Button>
            </form>
          </section>
        </div>

        {/* Right Column: Selected Skill Details, Aliases & Topics */}
        <div className="lg:col-span-8 space-y-5">
          {!selectedSkill ? (
            <div className="rounded-xl border border-border bg-zinc-950/80 p-8 text-center text-xs text-muted-foreground">
              Select or create a skill to manage aliases and topics.
            </div>
          ) : (
            <>
              {/* Skill Metadata */}
              <section className="rounded-xl border border-border bg-zinc-950/80 p-5 space-y-3">
                <h2 className="text-sm font-semibold text-foreground">
                  Skill Details
                </h2>
                <form
                  onSubmit={(e) => void handleUpdateSkill(e)}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                  <div className="sm:col-span-5 space-y-1">
                    <label
                      htmlFor="edit-skill-name"
                      className="text-[11px] text-muted-foreground"
                    >
                      Name
                    </label>
                    <input
                      id="edit-skill-name"
                      type="text"
                      required
                      value={editSkillName}
                      onChange={(e) => setEditSkillName(e.target.value)}
                      className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
                    />
                  </div>
                  <div className="sm:col-span-4 space-y-1">
                    <label
                      htmlFor="edit-skill-category"
                      className="text-[11px] text-muted-foreground"
                    >
                      Category
                    </label>
                    <input
                      id="edit-skill-category"
                      type="text"
                      required
                      value={editSkillCategory}
                      onChange={(e) => setEditSkillCategory(e.target.value)}
                      className="w-full rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      disabled={savingSkill}
                      className="w-full"
                    >
                      {savingSkill ? "Saving..." : "Save"}
                    </Button>
                  </div>
                </form>
              </section>

              {/* Alias Manager */}
              <section className="rounded-xl border border-border bg-zinc-950/80 p-5 space-y-3">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-semibold text-foreground">
                    Skill Aliases
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Case-insensitive synonyms matched during JD and Resume
                    extraction. Cross-skill collisions return 409 Conflict.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedSkill.aliases.length === 0 ? (
                    <span className="text-xs text-muted-foreground">
                      No aliases configured.
                    </span>
                  ) : (
                    selectedSkill.aliases.map((alias) => (
                      <span
                        key={alias}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-zinc-900/70 px-2.5 py-1 text-xs font-mono text-foreground"
                      >
                        <span>{alias}</span>
                        <button
                          type="button"
                          disabled={aliasBusy}
                          onClick={() => void handleRemoveAlias(alias)}
                          aria-label={`Remove alias ${alias}`}
                          className="text-muted-foreground hover:text-rose-400 transition-colors"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                <form
                  onSubmit={(e) => void handleAddAlias(e)}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    aria-label="New skill alias"
                    value={aliasInput}
                    onChange={(e) => setAliasInput(e.target.value)}
                    placeholder="Add alias (e.g. k8s, reactjs)..."
                    className="flex-1 rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={aliasBusy}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Alias
                  </Button>
                </form>

                {aliasError && (
                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-300 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>{aliasError}</span>
                  </div>
                )}
              </section>

              {/* Topic Manager */}
              <section className="rounded-xl border border-border bg-zinc-950/80 p-5 space-y-4">
                <h3 className="text-sm font-semibold text-foreground">
                  Topics ({selectedSkill.topics.length})
                </h3>

                <form
                  onSubmit={(e) => void handleCreateTopic(e)}
                  className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-2.5 items-center"
                >
                  <input
                    type="text"
                    aria-label="New topic name"
                    required
                    value={newTopicName}
                    onChange={(e) => setNewTopicName(e.target.value)}
                    placeholder="New topic name..."
                    className="xl:col-span-4 rounded-lg border border-border bg-zinc-900/60 px-3 py-1.5 text-xs text-foreground"
                  />
                  <select
                    aria-label="New topic level"
                    value={newTopicLevel}
                    onChange={(e) =>
                      setNewTopicLevel(e.target.value as SkillLevel)
                    }
                    className="xl:col-span-3 rounded-lg border border-border bg-zinc-900/60 px-2.5 py-1.5 text-xs text-foreground"
                  >
                    <option value="BEGINNER">BEGINNER</option>
                    <option value="INTERMEDIATE">INTERMEDIATE</option>
                    <option value="ADVANCED">ADVANCED</option>
                  </select>
                  <label className="xl:col-span-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={newTopicApproved}
                      onChange={(e) => setNewTopicApproved(e.target.checked)}
                      className="rounded border-border"
                    />
                    Approved
                  </label>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={creatingTopic}
                    className="xl:col-span-2 w-full"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </Button>
                </form>

                <div className="divide-y divide-border/70 border-t border-border">
                  {selectedSkill.topics.map((topic) => {
                    const isEditing = editingTopicId === topic.id;
                    const busy = savingTopicId === topic.id;

                    return (
                      <div
                        key={topic.id}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        {isEditing ? (
                          <div className="flex-1 flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              aria-label="Edit topic name"
                              value={editTopicName}
                              onChange={(e) => setEditTopicName(e.target.value)}
                              className="flex-1 min-w-[160px] rounded-md border border-border bg-zinc-900/60 px-2.5 py-1 text-xs text-foreground"
                            />
                            <select
                              aria-label="Edit topic level"
                              value={editTopicLevel}
                              onChange={(e) =>
                                setEditTopicLevel(e.target.value as SkillLevel)
                              }
                              className="rounded-md border border-border bg-zinc-900/60 px-2 py-1 text-xs text-foreground"
                            >
                              <option value="BEGINNER">BEGINNER</option>
                              <option value="INTERMEDIATE">INTERMEDIATE</option>
                              <option value="ADVANCED">ADVANCED</option>
                            </select>
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy}
                              onClick={() => void handleSaveTopicEdit(topic.id)}
                              className="h-7 text-xs"
                            >
                              <Check className="h-3 w-3" />
                              Save
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingTopicId(null)}
                              className="h-7 text-xs"
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full shrink-0",
                                  topic.approved
                                    ? "bg-emerald-400"
                                    : "bg-zinc-500"
                                )}
                              />
                              <span className="font-medium text-foreground">
                                {topic.name}
                              </span>
                              <span className="font-mono text-[11px] text-muted-foreground">
                                {topic.level}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleToggleTopicApproved(topic)
                                }
                                className="rounded-md border border-border bg-zinc-900/60 px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                              >
                                {topic.approved ? "Approved" : "Unapproved"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTopicId(topic.id);
                                  setEditTopicName(topic.name);
                                  setEditTopicLevel(topic.level);
                                }}
                                className="text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                              >
                                Edit
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
