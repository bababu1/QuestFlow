"use client";

import { useState } from 'react';
import type { Project } from '../page';

type ProjectListViewProps = {
    projects: Project[];
    onProjectSelect: (projectId: string) => void;
    onCreateProject: (name: string) => void;
    onUpdateProject: (id: string, newName: string) => void;
    onDeleteProject: (id: string) => void;
};

export default function ProjectListView({ 
    projects, 
    onProjectSelect, 
    onCreateProject, 
    onUpdateProject, 
    onDeleteProject 
}: ProjectListViewProps) {
    const [newProjectName, setNewProjectName] = useState("");

    const handleCreate = () => {
        if (newProjectName.trim()) {
            onCreateProject(newProjectName.trim());
            setNewProjectName("");
        }
    };

    const handleUpdate = (project: Project) => {
        const newName = prompt('새로운 프로젝트 이름을 입력하세요:', project.name);
        if (newName && newName.trim() !== "") {
            onUpdateProject(project.id, newName.trim());
        }
    };

    const handleDelete = (project: Project) => {
        if (confirm(`'${project.name}' 프로젝트를 삭제하시겠습니까?`)) {
            onDeleteProject(project.id);
        }
    };

    return (
        <div id="project-list-view" className="w-full h-screen flex flex-col items-center justify-center p-8">
            <div className="w-full max-w-2xl">
                <h1 className="text-4xl font-bold text-center mb-8">프로젝트 선택</h1>
                <div className="bg-gray-800 rounded-lg shadow-xl p-6 mb-8">
                    <h2 className="text-2xl font-semibold mb-4">새 프로젝트 생성</h2>
                    <div className="flex gap-4">
                        <input 
                            type="text" 
                            value={newProjectName}
                            onChange={(e) => setNewProjectName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                            className="flex-grow bg-gray-900 text-white rounded-md px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500" 
                            placeholder="프로젝트 이름을 입력하세요..."
                        />
                        <button 
                            onClick={handleCreate}
                            className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg shadow-md transition-transform transform hover:scale-105"
                        >
                            생성
                        </button>
                    </div>
                </div>
                <div className="bg-gray-800 rounded-lg shadow-xl p-6">
                    <h2 className="text-2xl font-semibold mb-4">기존 프로젝트</h2>
                    <ul id="project-list" className="space-y-3">
                        {projects.length > 0 ? (
                            projects.sort((a,b) => b.createdAt.getTime() - a.createdAt.getTime()).map(project => (
                                <li key={project.id} className="flex items-center justify-between bg-gray-700 p-3 rounded-lg">
                                    <span 
                                        className="font-semibold cursor-pointer hover:text-blue-400"
                                        onClick={() => onProjectSelect(project.id)}
                                    >
                                        {project.name}
                                    </span>
                                    <div className="flex gap-2">
                                        <button className="text-gray-400 hover:text-blue-400" onClick={() => handleUpdate(project)}>
                                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                                        </button>
                                        <button className="text-gray-400 hover:text-red-500" onClick={() => handleDelete(project)}>
                                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                                        </button>
                                    </div>
                                </li>
                            ))
                        ) : (
                            <li className="text-gray-500">생성된 프로젝트가 없습니다.</li>
                        )}
                    </ul>
                </div>
            </div>
        </div>
    );
}