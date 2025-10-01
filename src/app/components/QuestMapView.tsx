"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { Project, Node, Connection } from '../page';

// --- Prop 타입 정의 수정 ---
type QuestMapViewProps = {
    project: Project;
    nodes: Record<string, Node>; // 직접 받음
    connections: Connection[]; // 직접 받음
    setNodes: React.Dispatch<React.SetStateAction<Record<string, Node>>>; // 상태 변경 함수를 받음
    setConnections: React.Dispatch<React.SetStateAction<Connection[]>>; // 상태 변경 함수를 받음
    onBack: () => void;
    onSave: () => void; // 이름 변경
};

// --- 메인 컴포넌트 수정 ---
export default function QuestMapView({
    project,
    nodes, // props로 받음
    connections, // props로 받음
    setNodes, // props로 받음
    setConnections, // props로 받음
    onBack,
    onSave
}: QuestMapViewProps) {
    // 💥 컴포넌트 내부의 useState를 삭제합니다!
    // const [nodes, setNodes] = useState<Record<string, Node>>(project.nodes);
    // const [connections, setConnections] = useState<Connection[]>(project.connections);
    const [currentParentId, setCurrentParentId] = useState('root');
    
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number, y: number } | null>(null);
    const [draggingNode, setDraggingNode] = useState<{ id: string, offsetX: number, offsetY: number } | null>(null);
    
    const [editingNode, setEditingNode] = useState<Node | null>(null);
    const [confirmModal, setConfirmModal] = useState<{ message: string, onConfirm: () => void } | null>(null);

    const [panelWidth, setPanelWidth] = useState(300);
    const isResizing = useRef(false);

    const mapRef = useRef<HTMLDivElement>(null);
    const nodeRefs = useRef<Record<string, HTMLDivElement>>({});
    const longPressTimer = useRef<NodeJS.Timeout | null>(null);

    // 실시간 저장을 위한 useEffect
    useEffect(() => {
        const timer = setTimeout(() => {
            onSave();
        }, 500); // 500ms 디바운스
        return () => clearTimeout(timer);
    }, [nodes, connections, onSave]);

    // --- 렌더링 로직 ---
    const visibleNodes = useMemo(() => Object.values(nodes).filter(n => n.parentId === currentParentId), [nodes, currentParentId]);
    const visibleConnections = useMemo(() => {
        const visibleNodeIds = new Set(visibleNodes.map(n => n.id));
        return connections.filter(c => visibleNodeIds.has(c.from) && visibleNodeIds.has(c.to));
    }, [connections, visibleNodes]);

    // --- 이벤트 핸들러 및 로직 ---

    // 패널 리사이즈 핸들러
    const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        isResizing.current = true;
        document.addEventListener('mousemove', handleResizeMouseMove);
        document.addEventListener('mouseup', handleResizeMouseUp);
    }, []);

    const handleResizeMouseMove = useCallback((e: MouseEvent) => {
        if (!isResizing.current) return;
        const newWidth = window.innerWidth - e.clientX;
        if (newWidth > 200 && newWidth < 600) {
            setPanelWidth(newWidth);
        }
    }, []);

    const handleResizeMouseUp = useCallback(() => {
        isResizing.current = false;
        document.removeEventListener('mousemove', handleResizeMouseMove);
        document.removeEventListener('mouseup', handleResizeMouseUp);
    }, []);

    // 노드 드래그 핸들러
    const handleNodeMouseDown = useCallback((e: React.MouseEvent, nodeId: string) => {
        if (e.button !== 0) return;
        e.stopPropagation();

        const nodeElement = nodeRefs.current[nodeId];
        if (!nodeElement) return;
        const rect = nodeElement.getBoundingClientRect();
        
        const dragStart = {
            id: nodeId,
            offsetX: e.clientX - rect.left,
            offsetY: e.clientY - rect.top,
        };

        let isDragging = false;

        const handleMouseMove = (moveEvent: MouseEvent) => {
            if(longPressTimer.current) clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
            isDragging = true;

            if (!draggingNode) setDraggingNode(dragStart);
            
            if (!mapRef.current) return;
            const mapRect = mapRef.current.getBoundingClientRect();
            const x = moveEvent.clientX - mapRect.left - dragStart.offsetX;
            const y = moveEvent.clientY - mapRect.top - dragStart.offsetY;
            setNodes(prev => ({ ...prev, [nodeId]: { ...prev[nodeId], x, y } }));
        };

        const handleMouseUp = () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
            if (draggingNode) {
                setDraggingNode(null);
            }
            if(longPressTimer.current) clearTimeout(longPressTimer.current);

            // 클릭 처리 (드래그가 아닌 경우)
            if (!isDragging) {
                if (selectedNodeId && selectedNodeId !== nodeId && nodes[nodeId]?.type !== 'image') {
                    const exists = connections.some(c => c.from === selectedNodeId && c.to === nodeId);
                    if (!exists) {
                        const newConnection: Connection = { id: `conn_${Date.now()}`, from: selectedNodeId, to: nodeId };
                        setConnections(prev => [...prev, newConnection]);
                    }
                    setSelectedNodeId(null);
                }
            }
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);

        // 롱 프레스 (연결 시작)
        if (nodes[nodeId]?.type !== 'image') {
            longPressTimer.current = setTimeout(() => {
                longPressTimer.current = null;
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
                setSelectedNodeId(prev => prev === nodeId ? null : nodeId);
            }, 500);
        }
    }, [draggingNode, selectedNodeId, nodes, connections, setNodes, setConnections]);

    // 맵 컨텍스트 메뉴
    const handleMapContextMenu = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setSelectedNodeId(null);
        setContextMenu({ x: e.clientX, y: e.clientY });
    };

    // 노드/연결 생성 및 삭제
    const createNode = (type: 'chapter' | 'image') => {
        if (!mapRef.current || !contextMenu) return;
        const mapRect = mapRef.current.getBoundingClientRect();
        const newNodeId = 'node_' + Date.now();
        const newNode: Node = {
            id: newNodeId,
            title: type === 'chapter' ? '새 챕터' : '새 이미지',
            type: type,
            parentId: currentParentId,
            x: contextMenu.x - mapRect.left - (type === 'chapter' ? 80 : 100),
            y: contextMenu.y - mapRect.top - (type === 'chapter' ? 48 : 75),
            width: type === 'image' ? 200 : undefined,
            height: type === 'image' ? 150 : undefined,
        };
        setNodes(prev => ({ ...prev, [newNodeId]: newNode }));
    };

    const deleteConnection = (connId: string) => {
        setConnections(prev => prev.filter(c => c.id !== connId));
    };

    const deleteNodeRecursive = (nodeId: string) => {
        let newNodes = { ...nodes };
        let newConnections = [...connections];
        
        const nodesToDelete = [nodeId];
        const findChildren = (id) => {
            Object.values(newNodes).forEach(n => {
                if (n.parentId === id) {
                    nodesToDelete.push(n.id);
                    findChildren(n.id);
                }
            });
        };
        findChildren(nodeId);

        nodesToDelete.forEach(id => {
            newConnections = newConnections.filter(c => c.from !== id && c.to !== id);
            delete newNodes[id];
        });
        
        setNodes(newNodes);
        setConnections(newConnections);
        if (editingNode?.id === nodeId) setEditingNode(null);
    };

    // --- 렌더링 ---
    return (
        <>
            <div id="quest-map-view" className="flex w-screen h-screen" onClick={() => setContextMenu(null)}>
                <div id="quest-map-container" className="flex-grow relative">
                    <div id="back-to-projects" className="fixed top-4 left-4 z-30 text-white font-bold text-lg cursor-pointer hover:text-blue-400" onClick={onBack}>
                        &lt; 프로젝트 목록
                    </div>

                    <div ref={mapRef} id="quest-map" className="w-full h-full relative overflow-hidden bg-[radial-gradient(#374151_1px,transparent_0)] bg-[size:40px_40px]" onContextMenu={handleMapContextMenu}>
                        <svg id="connector-svg" className="absolute top-0 left-0 w-full h-full pointer-events-none z-[1]">
                            <defs>
                                <marker id="arrowhead" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="strokeWidth" markerWidth="8" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7280"></path></marker>
                                <marker id="arrowhead-hover" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="strokeWidth" markerWidth="8" markerHeight="6" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="#ef4444"></path></marker>
                            </defs>
                            <g>
                                {(() => {
                                    const processedConnections = new Set();
                                    const lines = [];

                                    for (const conn of visibleConnections) {
                                        if (processedConnections.has(conn.id)) continue;

                                        const fromNodeEl = nodeRefs.current[conn.from];
                                        const toNodeEl = nodeRefs.current[conn.to];
                                        if (!fromNodeEl || !toNodeEl) continue;

                                        const mapRect = mapRef.current!.getBoundingClientRect();
                                        const fromRect = fromNodeEl.getBoundingClientRect();
                                        const toRect = toNodeEl.getBoundingClientRect();

                                        const getElementVisualCenter = (rect: DOMRect) => ({
                                            x: rect.left - mapRect.left + rect.width / 2,
                                            y: rect.top - mapRect.top + rect.height / 2
                                        });

                                        const calculateArrowPoints = (startPoint: {x:number, y:number}, endPoint: {x:number, y:number}, targetEl: HTMLElement) => {
                                            const dx = endPoint.x - startPoint.x;
                                            const dy = endPoint.y - startPoint.y;
                                            const dist = Math.sqrt(dx*dx + dy*dy);
                                            if (dist < 1) return { x1: startPoint.x, y1: startPoint.y, x2: startPoint.x, y2: startPoint.y };
                                            
                                            const nodeWidth = targetEl.offsetWidth;
                                            const nodeHeight = targetEl.offsetHeight;
                                            const angle = Math.atan2(dy, dx);
                                            const absCos = Math.abs(Math.cos(angle));
                                            const absSin = Math.abs(Math.sin(angle));
                                            
                                            let magnitude = (nodeWidth / 2 * absSin <= nodeHeight / 2 * absCos) ? nodeWidth / 2 / absCos : nodeHeight / 2 / absSin;
                                            
                                            const finalX = endPoint.x - Math.cos(angle) * magnitude;
                                            const finalY = endPoint.y - Math.sin(angle) * magnitude;
                                            return { x1: startPoint.x, y1: startPoint.y, x2: finalX, y2: finalY };
                                        };

                                        const reverseConn = visibleConnections.find(c => c.from === conn.to && c.to === conn.from);

                                        if (reverseConn && !processedConnections.has(reverseConn.id)) {
                                            processedConnections.add(conn.id);
                                            processedConnections.add(reverseConn.id);

                                            const fromCenter = getElementVisualCenter(fromRect);
                                            const toCenter = getElementVisualCenter(toRect);

                                            const dx = toCenter.x - fromCenter.x, dy = toCenter.y - fromCenter.y;
                                            const dist = Math.sqrt(dx*dx + dy*dy);
                                            const offset = 8;
                                            const perpDx = -dy/dist, perpDy = dx/dist;

                                            const p1_start = { x: fromCenter.x + perpDx * offset, y: fromCenter.y + perpDy * offset };
                                            const p1_end = { x: toCenter.x + perpDx * offset, y: toCenter.y + perpDy * offset };
                                            const p1 = calculateArrowPoints(p1_start, p1_end, toNodeEl);
                                            lines.push(<line key={conn.id} x1={p1.x1} y1={p1.y1} x2={p1.x2} y2={p1.y2} className="stroke-gray-500 stroke-[3] transition-all hover:stroke-red-500 pointer-events-auto" markerEnd="url(#arrowhead)" onClick={(e) => { e.stopPropagation(); setConfirmModal({ message: '이 연결을 삭제하시겠습니까?', onConfirm: () => deleteConnection(conn.id) }); }} />);

                                            const p2_start = { x: toCenter.x - perpDx * offset, y: toCenter.y - perpDy * offset };
                                            const p2_end = { x: fromCenter.x - perpDx * offset, y: fromCenter.y - perpDy * offset };
                                            const p2 = calculateArrowPoints(p2_start, p2_end, fromNodeEl);
                                            lines.push(<line key={reverseConn.id} x1={p2.x1} y1={p2.y1} x2={p2.x2} y2={p2.y2} className="stroke-gray-500 stroke-[3] transition-all hover:stroke-red-500 pointer-events-auto" markerEnd="url(#arrowhead)" onClick={(e) => { e.stopPropagation(); setConfirmModal({ message: '이 연결을 삭제하시겠습니까?', onConfirm: () => deleteConnection(reverseConn.id) }); }} />);

                                        } else if (!reverseConn) {
                                            processedConnections.add(conn.id);
                                            const fromCenter = getElementVisualCenter(fromRect);
                                            const toCenter = getElementVisualCenter(toRect);
                                            const points = calculateArrowPoints(fromCenter, toCenter, toNodeEl);
                                            lines.push(<line key={conn.id} x1={points.x1} y1={points.y1} x2={points.x2} y2={points.y2} className="stroke-gray-500 stroke-[3] transition-all hover:stroke-red-500 pointer-events-auto" markerEnd="url(#arrowhead)" onClick={(e) => { e.stopPropagation(); setConfirmModal({ message: '이 연결을 삭제하시겠습니까?', onConfirm: () => deleteConnection(conn.id) }); }} />);
                                        }
                                    }
                                    return lines;
                                })()}
                            </g>
                        </svg>

                        {visibleNodes.map(node => (
                            <div
                                key={node.id}
                                ref={el => { if (el) nodeRefs.current[node.id] = el; }}
                                id={node.id}
                                className={`group absolute cursor-grab rounded-lg shadow-lg transition-all
                                    ${node.type === 'chapter' ? 'w-40 h-24 p-2 flex items-center justify-center text-center' : 'p-2 flex items-center justify-center'}
                                    ${selectedNodeId === node.id ? 'border-blue-500 border-2 ring-2 ring-blue-500' : 'border-gray-600 border-2'}
                                `}
                                style={{ left: node.x, top: node.y, backgroundColor: '#2d3748', width: node.width, height: node.height }}
                                onMouseDown={(e) => handleNodeMouseDown(e, node.id)}
                                onDoubleClick={() => { if(node.type === 'chapter') setCurrentParentId(node.id) }}
                            >
                                {node.type === 'chapter' ? (
                                    <p className="font-bold pointer-events-none select-none">{node.title}</p>
                                ) : (
                                    node.imageUrl ? 
                                    <img src={node.imageUrl} className="w-full h-full object-cover pointer-events-none" /> :
                                    <button onClick={() => { const url = prompt("이미지 URL:"); if(url) setNodes(p => ({...p, [node.id]: {...p[node.id], imageUrl: url}}))}} className="text-4xl text-gray-500 hover:text-gray-300">+</button>
                                )}
                                <div className="node-controls absolute top-[-12px] right-[-12px] hidden group-hover:flex gap-1 z-10">
                                    <button onClick={(e) => { e.stopPropagation(); setEditingNode(node); }} className="node-btn bg-gray-600 hover:bg-blue-500 w-6 h-6 rounded-full flex items-center justify-center text-white"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg></button>
                                    <button onClick={(e) => { e.stopPropagation(); setConfirmModal({ message: '정말로 이 노드를 삭제하시겠습니까?', onConfirm: () => deleteNodeRecursive(node.id) }); }} className="node-btn bg-gray-600 hover:bg-red-500 w-6 h-6 rounded-full flex items-center justify-center text-white"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>
                                </div>
                            </div>
                        ))}
                    </div>

                    {contextMenu && (
                        <div style={{ top: contextMenu.y, left: contextMenu.x }} className="fixed bg-gray-700 text-white rounded-md shadow-lg py-1 z-50">
                            <ul>
                                <li onClick={() => createNode('chapter')} className="px-4 py-2 hover:bg-gray-600 cursor-pointer">챕터 생성</li>
                                <li onClick={() => createNode('image')} className="px-4 py-2 hover:bg-gray-600 cursor-pointer">이미지 추가</li>
                            </ul>
                        </div>
                    )}
                </div>

                <div id="panel-resizer" className="w-[5px] h-full bg-gray-700 cursor-col-resize hover:bg-blue-500 transition-colors" onMouseDown={handleResizeMouseDown}></div>

                <div id="directory-tree-panel" style={{width: panelWidth}} className="min-w-[200px] max-w-[600px] h-full bg-gray-800 p-4 overflow-y-auto">
                    <h2 onClick={() => setCurrentParentId('root')} className={`text-xl font-bold mb-4 pb-2 border-b border-gray-600 cursor-pointer ${currentParentId === 'root' ? 'text-blue-400' : ''}`}>
                        {project.name}
                    </h2>
                    <DirectoryTree nodes={nodes} currentParentId={currentParentId} onSelect={setCurrentParentId} />
                </div>
            </div>

            {/* 모달들 */}
            {editingNode && <EditorModal node={editingNode} onClose={() => setEditingNode(null)} onSave={(updatedNode) => { setNodes(p => ({...p, [updatedNode.id]: updatedNode})); setEditingNode(null); }} />}
            {confirmModal && <ConfirmModal message={confirmModal.message} onConfirm={() => { confirmModal.onConfirm(); setConfirmModal(null); }} onCancel={() => setConfirmModal(null)} />}
        </>
    );
}

// --- 하위 컴포넌트들 ---

const DirectoryTree = ({ nodes, parentId = 'root', level = 0, currentParentId, onSelect }) => {
    const children = Object.values(nodes).filter(n => n.parentId === parentId).sort((a, b) => (a.type === 'image' ? 1 : -1) || a.title.localeCompare(b.title));
    if (children.length === 0) return null;

    return (
        <ul style={{ paddingLeft: level > 0 ? '1rem' : '0' }}>
            {children.map(node => (
                <li key={node.id}>
                    <div onClick={() => node.type !== 'image' && onSelect(node.id)} className={`tree-item flex items-center p-1 rounded cursor-pointer hover:bg-gray-700 ${currentParentId === node.id ? 'bg-blue-600 text-white' : ''}`}>
                        <span className="mr-2">{node.type === 'image' ? '🖼️' : (Object.values(nodes).some(n => n.parentId === node.id) ? '📁' : '📄')}</span>
                        <span>{node.title}</span>
                    </div>
                    <DirectoryTree nodes={nodes} parentId={node.id} level={level + 1} currentParentId={currentParentId} onSelect={onSelect} />
                </li>
            ))}
        </ul>
    );
};

const EditorModal = ({ node, onClose, onSave }) => {
    const [activeTab, setActiveTab] = useState('qdd');
    const [formData, setFormData] = useState({ title: node.title, qdd: node.qdd || '', intent: node.intent || '', scenario: node.scenario || '' });

    const handleSave = () => onSave({ ...node, ...formData });
    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    return (
        <div className="modal fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
            <div className="modal-content bg-gray-800 text-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col">
                <div className="flex justify-between items-center p-4 border-b border-gray-700">
                    <input type="text" name="title" value={formData.title} onChange={handleChange} className="text-2xl font-bold bg-transparent w-full focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-2" />
                    <button onClick={onClose} className="text-gray-400 hover:text-white text-3xl ml-4">&times;</button>
                </div>
                <div className="p-6 overflow-y-auto">
                    {node.type === 'chapter' && (
                        <>
                            <div className="border-b border-gray-700 mb-4">
                                <nav className="flex space-x-1">
                                    {['qdd', 'intent', 'scenario'].map(tab => (
                                        <button key={tab} onClick={() => setActiveTab(tab)} className={`tab-button py-2 px-4 text-sm font-medium rounded-t-md ${activeTab === tab ? 'border-blue-500 border-b-transparent border-t-2 border-x-2 bg-gray-800 text-blue-400' : 'text-gray-400'}`}>{tab.toUpperCase()}</button>
                                    ))}
                                </nav>
                            </div>
                            <textarea name={activeTab} value={formData[activeTab]} onChange={handleChange} className="w-full h-64 bg-gray-900 rounded p-2 focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder={`${activeTab} 내용을 입력하세요...`}></textarea>
                        </>
                    )}
                </div>
                <div className="p-4 border-t border-gray-700 mt-auto flex justify-end gap-3">
                    <button onClick={handleSave} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg">저장</button>
                </div>
            </div>
        </div>
    );
};

const ConfirmModal = ({ message, onConfirm, onCancel }) => (
    <div className="modal fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
        <div className="bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-sm text-center">
            <p className="text-lg mb-6">{message}</p>
            <div className="flex justify-center gap-4">
                <button onClick={onConfirm} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg">예</button>
                <button onClick={onCancel} className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded-lg">아니요</button>
            </div>
        </div>
    </div>
);
