"use client";

import { useState, useCallback, useEffect } from 'react';
import ProjectListView from './components/ProjectListView';
import QuestMapView from './components/QuestMapView';

// 데이터 타입을 정의합니다.
export type Node = {
    id: string;
    title: string;
    type: 'chapter' | 'image';
    parentId: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
    imageUrl?: string;
    qdd?: string;
    intent?: string;
    scenario?: string;
};

export type Connection = {
    id: string;
    from: string;
    to: string;
};

export type Project = {
    id: string;
    name: string;
    createdAt: Date;
    nodes: Record<string, Node>;
    connections: Connection[];
};

export default function Home() {
    const [projects, setProjects] = useState<Record<string, Project>>({});
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

    const createProject = (name: string) => {
        const newId = 'proj_' + Date.now();
        const newProject: Project = {
            id: newId,
            name,
            createdAt: new Date(),
            nodes: {},
            connections: []
        };
        setProjects(prev => ({ ...prev, [newId]: newProject }));
    };

    const updateProject = (id: string, newName: string) => {
        setProjects(prev => ({
            ...prev,
            [id]: { ...prev[id], name: newName }
        }));
    };

    const deleteProject = (id: string) => {
        setProjects(prev => {
            const newProjects = { ...prev };
            delete newProjects[id];
            return newProjects;
        });
    };

    const selectedProject = selectedProjectId ? projects[selectedProjectId] : null;
    const [nodes, setNodes] = useState<Record<string, Node>>(selectedProject?.nodes ?? {});
    const [connections, setConnections] = useState<Connection[]>(selectedProject?.connections ?? []);

    useEffect(() => {
        if (selectedProject) {
            setNodes(selectedProject.nodes);
            setConnections(selectedProject.connections);
        }
    }, [selectedProject]);

    const onSave = useCallback(() => {
        if (!selectedProjectId) return;
        setProjects(prev => ({
            ...prev,
            [selectedProjectId]: { ...prev[selectedProjectId], nodes, connections }
        }));
    }, [selectedProjectId, nodes, connections]);

    return (
        <main>
            {selectedProject ? (
                <QuestMapView
                    key={selectedProject.id}
                    project={selectedProject}
                    nodes={nodes}
                    connections={connections}
                    setNodes={setNodes}
                    setConnections={setConnections}
                    onBack={() => {
                        onSave();
                        setSelectedProjectId(null);
                    }}
                    onSave={onSave}
                />
            ) : (
                <ProjectListView
                    projects={Object.values(projects)}
                    onProjectSelect={(id) => setSelectedProjectId(id)}
                    onCreateProject={createProject}
                    onUpdateProject={updateProject}
                    onDeleteProject={deleteProject}
                />
            )}
        </main>
    );
}