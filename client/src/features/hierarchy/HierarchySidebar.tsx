import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronRight, FolderInput, Users } from 'lucide-react';
import { useSharedTree } from '../sharing/sharing-api';
import { prefetchTopicPage } from '../notes-page/use-page-autosave';
import { prefetchTopicQA } from '../qa-panel/use-qa-autosave';
import { HierarchyLayer } from './HierarchyLayer';
import {
  useCreateSubject,
  useCreateTopic,
  useCreateUnit,
  useDeleteSubject,
  useDeleteTopic,
  useDeleteUnit,
  useDuplicateTopic,
  useMoveTopic,
  useMoveUnit,
  useReorderSubjects,
  useReorderTopics,
  useReorderUnits,
  useTree,
  useUpdateSettings,
  useUpdateSubject,
  useUpdateTopic,
  useUpdateUnit,
} from './hierarchy-api';

interface HierarchySidebarProps {
  ownerId?: string;
  subjectId?: string;
  unitId?: string;
  topicId?: string;
  isSharedRoute?: boolean;
}

export function HierarchySidebar({
  ownerId,
  subjectId,
  unitId,
  topicId,
  isSharedRoute = false,
}: HierarchySidebarProps) {
  const navigate = useNavigate();
  const { data: tree, isLoading } = useTree();
  const { data: sharedGroups = [] } = useSharedTree();
  const updateSettings = useUpdateSettings();
  const [sharedOpen, setSharedOpen] = useState(false);

  const createSubject = useCreateSubject();
  const updateSubject = useUpdateSubject();
  const deleteSubject = useDeleteSubject();
  const reorderSubjects = useReorderSubjects();

  const createUnit = useCreateUnit();
  const updateUnit = useUpdateUnit();
  const deleteUnit = useDeleteUnit();
  const reorderUnits = useReorderUnits();

  const createTopic = useCreateTopic();
  const updateTopic = useUpdateTopic();
  const deleteTopic = useDeleteTopic();
  const duplicateTopic = useDuplicateTopic();
  const reorderTopics = useReorderTopics();
  const moveTopic = useMoveTopic();
  const moveUnit = useMoveUnit();

  const [activeLayer, setActiveLayer] = useState<'subjects' | 'units' | 'topics'>(
    unitId ? 'topics' : subjectId ? 'units' : 'subjects',
  );

  // Automatically focus the deepest selected layer and minimize others
  useEffect(() => {
    if (!subjectId) {
      setActiveLayer('subjects');
    } else if (!unitId) {
      setActiveLayer('units');
    } else {
      setActiveLayer('topics');
    }
  }, [subjectId, unitId, topicId]);

  if (isLoading || !tree) {
    return (
      <div className="h-full flex items-center justify-center bg-[#efe7d8] font-ui text-xs text-neutral-500">
        Loading tabs...
      </div>
    );
  }

  const activeSharedGroup = isSharedRoute
    ? sharedGroups.find(
        (g) =>
          (ownerId && g.owner.id === ownerId) ||
          (topicId && g.topics.some((t) => t.id === topicId)),
      )
    : undefined;

  const activeSubjects = activeSharedGroup ? activeSharedGroup.subjects : tree.subjects;
  const activeUnitsPool = activeSharedGroup ? activeSharedGroup.units : tree.units;
  const activeTopicsPool = activeSharedGroup ? activeSharedGroup.topics : tree.topics;

  const unitsForSubject = subjectId
    ? activeUnitsPool.filter((u) => u.subjectId === subjectId)
    : [];
  const topicsForUnit = unitId ? activeTopicsPool.filter((t) => t.unitId === unitId) : [];

  const isViewingShared = Boolean(activeSharedGroup);

  return (
    <div className="h-full flex flex-col bg-[#efe7d8] overflow-hidden">
      {/* Back to own notebook when viewing a shared hierarchy */}
      {isViewingShared && activeSharedGroup && (
        <div className="shrink-0 border-b border-[var(--border-soft)] bg-[#d6e6fa]/60 px-3 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1 font-ui text-xs font-semibold text-ink-blue hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> My Notebook
          </button>
          <span className="font-ui text-[11px] font-bold text-ink-blue truncate">
            @{activeSharedGroup.owner.username}
          </span>
        </div>
      )}

      {/* Shared with me section */}
      {!isViewingShared && sharedGroups.length > 0 && (
        <div className="shrink-0 border-b border-[var(--border-soft)] bg-[#e7decb]/90">
          <button
            type="button"
            onClick={() => setSharedOpen((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2 font-ui text-xs font-bold text-ink-blue hover:bg-black/5"
          >
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" /> Shared with me ({sharedGroups.length})
            </span>
            {sharedOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          {sharedOpen && (
            <div className="max-h-44 overflow-y-auto px-2 pb-2 space-y-1">
              {sharedGroups.map((g) => (
                <button
                  key={g.owner.id}
                  type="button"
                  onClick={() => navigate(`/shared/${g.owner.id}`)}
                  className="w-full flex items-center justify-between rounded-md bg-white/70 px-2.5 py-1.5 font-ui text-xs font-semibold text-ink-blue hover:bg-white transition-colors"
                >
                  <span>@{g.owner.username}</span>
                  <span className="text-[10px] font-normal text-neutral-500">
                    {g.subjects.length} subj · {g.topics.length} topics
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Stacked 3-layer tabs (one expanded at a time, others minimized) */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <HierarchyLayer
          title="Subjects"
          layerIndex={0}
          items={activeSubjects}
          selectedId={subjectId}
          readOnly={isViewingShared}
          collapsed={activeLayer !== 'subjects'}
          onExpand={() => setActiveLayer('subjects')}
          onToggleCollapse={() => {
            if (activeLayer !== 'subjects') setActiveLayer('subjects');
            else if (unitId) setActiveLayer('topics');
            else if (subjectId) setActiveLayer('units');
          }}
          onSelect={(id) => {
            if (isViewingShared && activeSharedGroup) {
              navigate(`/shared/${activeSharedGroup.owner.id}/s/${id}`);
            } else {
              navigate(`/s/${id}`);
            }
            setActiveLayer('units');
          }}
          onCreate={async (name) => {
            const res = await createSubject.mutateAsync({ name });
            navigate(`/s/${res.subject.id}`);
            setActiveLayer('units');
          }}
          onRename={(id, name) => updateSubject.mutate({ id, name })}
          onColorChange={(id, color) => updateSubject.mutate({ id, color })}
          onDelete={(id) => {
            deleteSubject.mutate(id);
            if (subjectId === id) navigate('/');
          }}
          onReorder={(ids) => reorderSubjects.mutate(ids)}
          emptyText={isViewingShared ? 'No shared subjects' : 'Add a subject'}
        />

        {subjectId && (
          <HierarchyLayer
            title="Units"
            layerIndex={1}
            items={unitsForSubject}
            selectedId={unitId}
            readOnly={isViewingShared}
            collapsed={activeLayer !== 'units'}
            onExpand={() => setActiveLayer('units')}
            onToggleCollapse={() => {
              if (activeLayer !== 'units') setActiveLayer('units');
              else if (unitId) setActiveLayer('topics');
              else setActiveLayer('subjects');
            }}
            onSelect={(id) => {
              if (isViewingShared && activeSharedGroup) {
                navigate(`/shared/${activeSharedGroup.owner.id}/s/${subjectId}/u/${id}`);
              } else {
                navigate(`/s/${subjectId}/u/${id}`);
              }
              setActiveLayer('topics');
            }}
            onCreate={async (name) => {
              const res = await createUnit.mutateAsync({ subjectId, name });
              navigate(`/s/${subjectId}/u/${res.unit.id}`);
              setActiveLayer('topics');
            }}
            onRename={(id, name) => updateUnit.mutate({ id, name })}
            onColorChange={(id, color) => updateUnit.mutate({ id, color })}
            onDelete={(id) => {
              deleteUnit.mutate(id);
              if (unitId === id) navigate(`/s/${subjectId}`);
            }}
            onReorder={(ids) => reorderUnits.mutate(ids)}
            extraMenuItems={
              isViewingShared
                ? undefined
                : (item, closeMenu) => (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          closeMenu();
                          const res = await moveUnit.mutateAsync({
                            id: item.id,
                            promoteToSubject: true,
                          });
                          if (res.createdSubject) {
                            navigate(`/s/${res.createdSubject.id}/u/${res.unit.id}`);
                          }
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-1.5 hover:bg-black/5 text-left"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" /> Promote to Subject
                      </button>
                      {activeSubjects
                        .filter((s) => s.id !== subjectId)
                        .map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={async () => {
                              closeMenu();
                              await moveUnit.mutateAsync({ id: item.id, targetSubjectId: s.id });
                              navigate(`/s/${s.id}/u/${item.id}`);
                            }}
                            className="flex w-full items-center gap-2 px-2.5 py-1.5 hover:bg-black/5 text-left truncate"
                          >
                            <FolderInput className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">Move → {s.name}</span>
                          </button>
                        ))}
                    </>
                  )
            }
            emptyText={isViewingShared ? 'No shared units' : 'Add a unit'}
          />
        )}

        {subjectId && unitId && (
          <HierarchyLayer
            title="Topics"
            layerIndex={2}
            items={topicsForUnit}
            selectedId={topicId}
            readOnly={isViewingShared}
            collapsed={activeLayer !== 'topics'}
            onExpand={() => setActiveLayer('topics')}
            allowTopicType
            onToggleCollapse={() => {
              if (activeLayer !== 'topics') setActiveLayer('topics');
              else setActiveLayer('units');
            }}
            onSelect={(id) => {
              if (isViewingShared && activeSharedGroup) {
                navigate(
                  `/shared/${activeSharedGroup.owner.id}/s/${subjectId}/u/${unitId}/t/${id}`,
                );
              } else {
                updateSettings.mutate({ lastTopicId: id });
                navigate(`/s/${subjectId}/u/${unitId}/t/${id}`);
              }
            }}
            onHoverItem={(id) => {
              void prefetchTopicPage(id, isViewingShared);
              void prefetchTopicQA(id, isViewingShared);
            }}
            onCreate={async (name, type) => {
              const res = await createTopic.mutateAsync({
                unitId,
                name,
                type: type ?? 'NOTES',
              });
              updateSettings.mutate({ lastTopicId: res.topic.id });
              navigate(`/s/${subjectId}/u/${unitId}/t/${res.topic.id}`);
            }}
            onRename={(id, name) => updateTopic.mutate({ id, name })}
            onColorChange={(id, color) => updateTopic.mutate({ id, color })}
            onDelete={(id) => {
              deleteTopic.mutate(id);
              if (topicId === id) navigate(`/s/${subjectId}/u/${unitId}`);
            }}
            onDuplicate={(id) => duplicateTopic.mutate(id)}
            onTogglePin={(id, pinned) => updateTopic.mutate({ id, pinned })}
            onReorder={(ids) => reorderTopics.mutate(ids)}
            extraMenuItems={
              isViewingShared
                ? undefined
                : (item, closeMenu) => (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          closeMenu();
                          const res = await moveTopic.mutateAsync({
                            id: item.id,
                            promoteToUnit: true,
                          });
                          if (res.createdUnit) {
                            navigate(`/s/${subjectId}/u/${res.createdUnit.id}/t/${res.topic.id}`);
                          }
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-1.5 hover:bg-black/5 text-left"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" /> Promote to Unit
                      </button>
                      {unitsForSubject
                        .filter((u) => u.id !== unitId)
                        .map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={async () => {
                              closeMenu();
                              await moveTopic.mutateAsync({ id: item.id, targetUnitId: u.id });
                              navigate(`/s/${subjectId}/u/${u.id}/t/${item.id}`);
                            }}
                            className="flex w-full items-center gap-2 px-2.5 py-1.5 hover:bg-black/5 text-left truncate"
                          >
                            <FolderInput className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">Move → {u.name}</span>
                          </button>
                        ))}
                    </>
                  )
            }
            emptyText="Add a topic"
          />
        )}
      </div>
    </div>
  );
}
