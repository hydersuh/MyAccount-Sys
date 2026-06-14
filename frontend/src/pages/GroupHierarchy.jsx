import React, { useState, useEffect } from "react";
import api from "../api/client";
import { format } from "date-fns";
import toast from "react-hot-toast";
import {
  PlusIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  FolderIcon,
  FolderOpenIcon,
  DocumentIcon,
  CubeIcon,
  BanknotesIcon,
} from "@heroicons/react/24/outline";

function GroupHierarchy() {
  const [activeTab, setActiveTab] = useState("main");
  const [mainGroups, setMainGroups] = useState([]);
  const [subMainGroups, setSubMainGroups] = useState([]);
  const [groups, setGroups] = useState([]);
  const [subGroups, setSubGroups] = useState([]);
  const [ledgers, setLedgers] = useState([]);
  const [hierarchyTree, setHierarchyTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [expandedNodes, setExpandedNodes] = useState({});
  const [formData, setFormData] = useState({
    PrimName: "",
    PrimCode: "",
    Description: "",
    PrimID: "",
    SubName: "",
    SubCode: "",
    GroupName: "",
    GroupCode: "",
    SubGroupID: "",
    GroupID: "",
    NormalSide: "", // Changed from "Dr" to empty string
    SubPrimID: "",
    IsActive: 1,
    // Ledger fields
    LedgerName: "",
    LedgerCode: "",
    OpeningBalance: 0,
    OpeningBalanceType: "Dr",
  });

  const tabs = [
    { id: "main", name: "Main Groups", level: 1 },
    { id: "submain", name: "Sub-Main Groups", level: 2 },
    { id: "group", name: "Groups", level: 3 },
    { id: "subgroup", name: "Sub-Groups", level: 4 },
    { id: "ledger", name: "Ledgers", level: 5 },
    { id: "tree", name: "Hierarchy Tree", level: 6 },
  ];

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  // Fetch parent data when modal opens
  useEffect(() => {
    if (showModal) {
      fetchParentDataForForm();
    }
  }, [showModal, activeTab]);

  const fetchParentDataForForm = async () => {
    try {
      switch (activeTab) {
        case "submain":
          const mainRes = await api.get("/group-hierarchy/main");
          setMainGroups(mainRes.data);
          break;
        case "group":
          const subMainRes = await api.get("/group-hierarchy/sub-main");
          setSubMainGroups(subMainRes.data);
          break;
        case "subgroup":
          const groupRes = await api.get("/group-hierarchy/group");
          setGroups(groupRes.data);
          break;
        case "ledger":
          const subgroupRes = await api.get("/group-hierarchy/subgroup");
          setSubGroups(subgroupRes.data);
          break;
      }
    } catch (error) {
      console.error("Error fetching parent data:", error);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      switch (activeTab) {
        case "main":
          const mainRes = await api.get("/group-hierarchy/main");
          setMainGroups(mainRes.data);
          break;
        case "submain":
          const subMainRes = await api.get("/group-hierarchy/sub-main");
          setSubMainGroups(subMainRes.data);
          // Fetch main groups for dropdown
          const mainForSubMain = await api.get("/group-hierarchy/main");
          setMainGroups(mainForSubMain.data);
          break;
        case "group":
          const groupRes = await api.get("/group-hierarchy/group");
          setGroups(groupRes.data);
          // Fetch sub-main groups for dropdown
          const subMainForGroup = await api.get("/group-hierarchy/sub-main");
          setSubMainGroups(subMainForGroup.data);
          break;
        case "subgroup":
          const subgroupRes = await api.get("/group-hierarchy/subgroup");
          setSubGroups(subgroupRes.data);
          // Fetch groups for dropdown
          const groupForSubgroup = await api.get("/group-hierarchy/group");
          setGroups(groupForSubgroup.data);
          break;
        case "ledger":
          const ledgerRes = await api.get("/group-hierarchy/ledger");
          setLedgers(ledgerRes.data);
          // Fetch sub-groups for dropdown
          const subgroupForLedger = await api.get("/group-hierarchy/subgroup");
          setSubGroups(subgroupForLedger.data);
          break;
        case "tree":
          const treeRes = await api.get("/group-hierarchy/hierarchy-tree");
          setHierarchyTree(treeRes.data);
          break;
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      let endpoint = "";
      let payload = {};

      switch (activeTab) {
        case "main":
          endpoint = editingId
            ? `/group-hierarchy/main/${editingId}`
            : "/group-hierarchy/main";
          payload = {
            PrimName: formData.PrimName,
            PrimCode: formData.PrimCode,
            Description: formData.Description,
            IsActive: formData.IsActive,
          };
          break;
        case "submain":
          endpoint = editingId
            ? `/group-hierarchy/sub-main/${editingId}`
            : "/group-hierarchy/sub-main";
          payload = {
            PrimID: parseInt(formData.PrimID),
            SubName: formData.SubName,
            SubCode: formData.SubCode,
            Description: formData.Description,
            IsActive: formData.IsActive,
          };
          break;
        case "group":
          endpoint = editingId
            ? `/group-hierarchy/group/${editingId}`
            : "/group-hierarchy/group";
          payload = {
            SubPrimID: parseInt(formData.SubPrimID),
            GroupName: formData.GroupName,
            GroupCode: formData.GroupCode,
            NormalSide: formData.NormalSide || null, // Send null if empty
            Description: formData.Description,
            IsActive: formData.IsActive,
          };
          break;
        case "subgroup":
          endpoint = editingId
            ? `/group-hierarchy/subgroup/${editingId}`
            : "/group-hierarchy/subgroup";
          payload = {
            GroupID: parseInt(formData.GroupID),
            SubName: formData.SubName,
            SubCode: formData.SubCode,
            NormalSide: formData.NormalSide || null, // Send null if empty
            Description: formData.Description,
            IsActive: formData.IsActive,
          };
          break;
        case "ledger":
          endpoint = editingId
            ? `/group-hierarchy/ledger/${editingId}`
            : "/group-hierarchy/ledger";
          payload = {
            SubGroupID: parseInt(formData.SubGroupID),
            LedgerName: formData.LedgerName,
            LedgerCode: formData.LedgerCode,
            OpeningBalance: parseFloat(formData.OpeningBalance) || 0,
            OpeningBalanceType: formData.OpeningBalanceType,
            NormalSide: formData.NormalSide || null, // Send null if empty
            Description: formData.Description,
            IsActive: formData.IsActive,
          };
          break;
      }

      if (editingId) {
        await api.put(endpoint, payload);
        toast.success("Updated successfully");
      } else {
        await api.post(endpoint, payload);
        toast.success("Created successfully");
      }

      setShowModal(false);
      resetForm();
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || "Operation failed");
    }
  };

  const handleEdit = (item) => {
    setEditingId(
      item.PrimID ||
        item.SubPrimID ||
        item.GroupID ||
        item.SubGroupID ||
        item.LedgerID,
    );
    switch (activeTab) {
      case "main":
        setFormData({
          PrimName: item.PrimName,
          PrimCode: item.PrimCode,
          Description: item.Description || "",
          IsActive: item.IsActive,
        });
        break;
      case "submain":
        setFormData({
          PrimID: item.PrimID,
          SubName: item.SubName,
          SubCode: item.SubCode,
          Description: item.Description || "",
          IsActive: item.IsActive,
        });
        break;
      case "group":
        setFormData({
          SubPrimID: item.SubPrimID,
          GroupName: item.GroupName,
          GroupCode: item.GroupCode,
          NormalSide: item.NormalSide || "", // Handle null/undefined
          Description: item.Description || "",
          IsActive: item.IsActive,
        });
        break;
      case "subgroup":
        setFormData({
          GroupID: item.GroupID,
          SubName: item.SubName,
          SubCode: item.SubCode,
          NormalSide: item.NormalSide || "", // Handle null/undefined
          Description: item.Description || "",
          IsActive: item.IsActive,
        });
        break;
      case "ledger":
        setFormData({
          SubGroupID: item.SubGroupID,
          LedgerName: item.LedgerName,
          LedgerCode: item.LedgerCode,
          OpeningBalance: item.OpeningBalance || 0,
          OpeningBalanceType: item.OpeningBalanceType || "Dr",
          NormalSide: item.NormalSide || "", // Handle null/undefined
          Description: item.Description || "",
          IsActive: item.IsActive,
        });
        break;
    }
    setShowModal(true);
  };

  const handleDelete = async () => {
    try {
      let endpoint = "";
      switch (activeTab) {
        case "main":
          endpoint = `/group-hierarchy/main/${selectedItem.PrimID}`;
          break;
        case "submain":
          endpoint = `/group-hierarchy/sub-main/${selectedItem.SubPrimID}`;
          break;
        case "group":
          endpoint = `/group-hierarchy/group/${selectedItem.GroupID}`;
          break;
        case "subgroup":
          endpoint = `/group-hierarchy/subgroup/${selectedItem.SubGroupID}`;
          break;
        case "ledger":
          endpoint = `/group-hierarchy/ledger/${selectedItem.LedgerID}`;
          break;
      }
      await api.delete(endpoint);
      toast.success("Deleted successfully");
      setShowDeleteModal(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || "Delete failed");
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      PrimName: "",
      PrimCode: "",
      Description: "",
      PrimID: "",
      SubName: "",
      SubCode: "",
      GroupName: "",
      GroupCode: "",
      SubGroupID: "",
      GroupID: "",
      NormalSide: "", // Changed from "Dr" to empty string
      SubPrimID: "",
      IsActive: 1,
      LedgerName: "",
      LedgerCode: "",
      OpeningBalance: 0,
      OpeningBalanceType: "Dr",
    });
  };

  const toggleNode = (nodeId) => {
    setExpandedNodes((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const renderHierarchyTree = (nodes, level = 0) => {
    return nodes.map((node) => (
      <div key={node.id} className="ml-4" style={{ marginLeft: level * 20 }}>
        <div className="flex items-center py-2 hover:bg-gray-50 rounded-lg px-2">
          {node.subMains || node.groups || node.subgroups || node.ledgers ? (
            <button onClick={() => toggleNode(node.id)} className="mr-2">
              {expandedNodes[node.id] ? (
                <ChevronDownIcon className="h-4 w-4 text-gray-500" />
              ) : (
                <ChevronRightIcon className="h-4 w-4 text-gray-500" />
              )}
            </button>
          ) : (
            <div className="w-6" />
          )}
          {level === 0 && <FolderIcon className="h-5 w-5 text-blue-500 mr-2" />}
          {level === 1 && (
            <FolderOpenIcon className="h-5 w-5 text-green-500 mr-2" />
          )}
          {level === 2 && <CubeIcon className="h-5 w-5 text-yellow-500 mr-2" />}
          {level === 3 && (
            <DocumentIcon className="h-5 w-5 text-purple-500 mr-2" />
          )}
          {level >= 4 && (
            <BanknotesIcon className="h-5 w-5 text-teal-500 mr-2" />
          )}
          <span className="font-medium text-gray-900">{node.name}</span>
          <span className="ml-2 text-xs text-gray-500">({node.code})</span>
          {node.openingBalance !== undefined && (
            <span className="ml-2 text-xs text-gray-500">
              | Opening: {node.openingBalanceType}{" "}
              {node.openingBalance?.toLocaleString()}
            </span>
          )}
          {node.normalSide && (
            <span
              className={`ml-2 text-xs px-2 py-0.5 rounded-full ${node.normalSide === "Dr" ? "bg-blue-100 text-blue-800" : "bg-orange-100 text-orange-800"}`}
            >
              {node.normalSide}
            </span>
          )}
        </div>
        {expandedNodes[node.id] && node.subMains && (
          <div className="ml-6">
            {renderHierarchyTree(node.subMains, level + 1)}
          </div>
        )}
        {expandedNodes[node.id] && node.groups && (
          <div className="ml-6">
            {renderHierarchyTree(node.groups, level + 1)}
          </div>
        )}
        {expandedNodes[node.id] && node.subgroups && (
          <div className="ml-6">
            {renderHierarchyTree(node.subgroups, level + 1)}
          </div>
        )}
        {expandedNodes[node.id] && node.ledgers && (
          <div className="ml-6">
            {renderHierarchyTree(node.ledgers, level + 1)}
          </div>
        )}
      </div>
    ));
  };

  const renderTable = () => {
    const columns = {
      main: ["Code", "Name", "Description", "Status", "Actions"],
      submain: [
        "Code",
        "Name",
        "Main Group",
        "Description",
        "Status",
        "Actions",
      ],
      group: [
        "Code",
        "Name",
        "Sub-Main",
        "Normal Side",
        "Description",
        "Status",
        "Actions",
      ],
      subgroup: [
        "Code",
        "Name",
        "Group",
        "Normal Side",
        "Description",
        "Status",
        "Actions",
      ],
      ledger: [
        "Code",
        "Name",
        "Sub-Group",
        "Normal Side",
        "Opening Balance",
        "Description",
        "Status",
        "Actions",
      ],
    };

    const getData = () => {
      switch (activeTab) {
        case "main":
          return mainGroups;
        case "submain":
          return subMainGroups;
        case "group":
          return groups;
        case "subgroup":
          return subGroups;
        case "ledger":
          return ledgers;
        default:
          return [];
      }
    };

    const data = getData();

    return (
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              {columns[activeTab].map((col) => (
                <th
                  key={col}
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns[activeTab].length}
                  className="text-center py-8 text-gray-500"
                >
                  No records found. Click "Add New" to create one.
                </td>
              </tr>
            ) : (
              data.map((item) => (
                <tr
                  key={
                    item.PrimID ||
                    item.SubPrimID ||
                    item.GroupID ||
                    item.SubGroupID ||
                    item.LedgerID
                  }
                  className="hover:bg-gray-50"
                >
                  {activeTab === "main" && (
                    <>
                      <td className="px-6 py-4 text-sm font-mono text-gray-600">
                        {item.PrimCode}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {item.PrimName}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.Description || "-"}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${item.IsActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}
                        >
                          {item.IsActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </>
                  )}
                  {activeTab === "submain" && (
                    <>
                      <td className="px-6 py-4 text-sm font-mono text-gray-600">
                        {item.SubCode}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {item.SubName}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.PrimName}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.Description || "-"}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${item.IsActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}
                        >
                          {item.IsActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </>
                  )}
                  {activeTab === "group" && (
                    <>
                      <td className="px-6 py-4 text-sm font-mono text-gray-600">
                        {item.GroupCode}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {item.GroupName}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.SubMainName}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {item.NormalSide ? (
                          <span
                            className={`px-2 py-1 text-xs rounded-full ${item.NormalSide === "Dr" ? "bg-blue-100 text-blue-800" : "bg-orange-100 text-orange-800"}`}
                          >
                            {item.NormalSide}
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs text-gray-400">
                            -
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.Description || "-"}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${item.IsActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}
                        >
                          {item.IsActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </>
                  )}
                  {activeTab === "subgroup" && (
                    <>
                      <td className="px-6 py-4 text-sm font-mono text-gray-600">
                        {item.SubCode}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {item.SubName}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.GroupName}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {item.NormalSide ? (
                          <span
                            className={`px-2 py-1 text-xs rounded-full ${item.NormalSide === "Dr" ? "bg-blue-100 text-blue-800" : "bg-orange-100 text-orange-800"}`}
                          >
                            {item.NormalSide}
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs text-gray-400">
                            -
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.Description || "-"}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${item.IsActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}
                        >
                          {item.IsActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </>
                  )}
                  {activeTab === "ledger" && (
                    <>
                      <td className="px-6 py-4 text-sm font-mono text-gray-600">
                        {item.LedgerCode}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">
                        {item.LedgerName}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.SubGroupName}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        {item.NormalSide ? (
                          <span
                            className={`px-2 py-1 text-xs rounded-full ${item.NormalSide === "Dr" ? "bg-blue-100 text-blue-800" : "bg-orange-100 text-orange-800"}`}
                          >
                            {item.NormalSide}
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs text-gray-400">
                            -
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span
                          className={`font-mono ${item.OpeningBalance !== 0 ? (item.OpeningBalance > 0 ? "text-green-600" : "text-red-600") : "text-gray-500"}`}
                        >
                          {item.OpeningBalanceType}{" "}
                          {Math.abs(item.OpeningBalance || 0).toLocaleString()}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.Description || "-"}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${item.IsActive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}
                        >
                          {item.IsActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </>
                  )}
                  <td className="px-6 py-4 text-sm text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => handleEdit(item)}
                        className="text-indigo-600 hover:text-indigo-900"
                        title="Edit"
                      >
                        <PencilIcon className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedItem(item);
                          setShowDeleteModal(true);
                        }}
                        className="text-red-600 hover:text-red-900"
                        title="Delete"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  };

  const renderForm = () => {
    switch (activeTab) {
      case "main":
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Group Code *
              </label>
              <input
                type="text"
                required
                value={formData.PrimCode}
                onChange={(e) =>
                  setFormData({ ...formData, PrimCode: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., AST"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Group Name *
              </label>
              <input
                type="text"
                required
                value={formData.PrimName}
                onChange={(e) =>
                  setFormData({ ...formData, PrimName: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., Assets"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                rows="2"
                value={formData.Description}
                onChange={(e) =>
                  setFormData({ ...formData, Description: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="Optional description"
              />
            </div>
          </>
        );

      case "submain":
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Parent Main Group *
              </label>
              <select
                required
                value={formData.PrimID}
                onChange={(e) =>
                  setFormData({ ...formData, PrimID: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">Select Main Group</option>
                {mainGroups.map((mg) => (
                  <option key={mg.PrimID} value={mg.PrimID}>
                    {mg.PrimName} ({mg.PrimCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Sub-Main Code *
              </label>
              <input
                type="text"
                required
                value={formData.SubCode}
                onChange={(e) =>
                  setFormData({ ...formData, SubCode: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., CUR"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Sub-Main Name *
              </label>
              <input
                type="text"
                required
                value={formData.SubName}
                onChange={(e) =>
                  setFormData({ ...formData, SubName: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., Current Assets"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                rows="2"
                value={formData.Description}
                onChange={(e) =>
                  setFormData({ ...formData, Description: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="Optional description"
              />
            </div>
          </>
        );

      case "group":
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Parent Sub-Main Group *
              </label>
              <select
                required
                value={formData.SubPrimID}
                onChange={(e) =>
                  setFormData({ ...formData, SubPrimID: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">Select Sub-Main Group</option>
                {subMainGroups.map((sm) => (
                  <option key={sm.SubPrimID} value={sm.SubPrimID}>
                    {sm.SubName} ({sm.SubCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Group Code *
              </label>
              <input
                type="text"
                required
                value={formData.GroupCode}
                onChange={(e) =>
                  setFormData({ ...formData, GroupCode: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., CASH"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Group Name *
              </label>
              <input
                type="text"
                required
                value={formData.GroupName}
                onChange={(e) =>
                  setFormData({ ...formData, GroupName: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., Cash & Bank"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Normal Side (Optional)
              </label>
              <select
                value={formData.NormalSide}
                onChange={(e) =>
                  setFormData({ ...formData, NormalSide: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">Not Specified</option>
                <option value="Dr">Debit (Dr)</option>
                <option value="Cr">Credit (Cr)</option>
              </select>
              <p className="mt-1 text-xs text-gray-500">
                Optional field - leave empty if not applicable
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                rows="2"
                value={formData.Description}
                onChange={(e) =>
                  setFormData({ ...formData, Description: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="Optional description"
              />
            </div>
          </>
        );

      case "subgroup":
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Parent Group *
              </label>
              <select
                required
                value={formData.GroupID}
                onChange={(e) =>
                  setFormData({ ...formData, GroupID: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">Select Group</option>
                {groups.map((g) => (
                  <option key={g.GroupID} value={g.GroupID}>
                    {g.GroupName} ({g.GroupCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Sub-Group Code *
              </label>
              <input
                type="text"
                required
                value={formData.SubCode}
                onChange={(e) =>
                  setFormData({ ...formData, SubCode: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., BANK"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Sub-Group Name *
              </label>
              <input
                type="text"
                required
                value={formData.SubName}
                onChange={(e) =>
                  setFormData({ ...formData, SubName: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., Bank Accounts"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Normal Side (Optional)
              </label>
              <select
                value={formData.NormalSide}
                onChange={(e) =>
                  setFormData({ ...formData, NormalSide: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">Not Specified</option>
                <option value="Dr">Debit (Dr)</option>
                <option value="Cr">Credit (Cr)</option>
              </select>
              <p className="mt-1 text-xs text-gray-500">
                Optional field - leave empty if not applicable
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                rows="2"
                value={formData.Description}
                onChange={(e) =>
                  setFormData({ ...formData, Description: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="Optional description"
              />
            </div>
          </>
        );

      case "ledger":
        return (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Parent Sub-Group *
              </label>
              <select
                required
                value={formData.SubGroupID}
                onChange={(e) =>
                  setFormData({ ...formData, SubGroupID: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">Select Sub-Group</option>
                {subGroups.map((sg) => (
                  <option key={sg.SubGroupID} value={sg.SubGroupID}>
                    {sg.SubName} ({sg.SubCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Ledger Code *
              </label>
              <input
                type="text"
                required
                value={formData.LedgerCode}
                onChange={(e) =>
                  setFormData({ ...formData, LedgerCode: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., HDFC001"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Ledger Name *
              </label>
              <input
                type="text"
                required
                value={formData.LedgerName}
                onChange={(e) =>
                  setFormData({ ...formData, LedgerName: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="e.g., HDFC Bank Current Account"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Normal Side (Optional)
              </label>
              <select
                value={formData.NormalSide}
                onChange={(e) =>
                  setFormData({ ...formData, NormalSide: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="">Not Specified</option>
                <option value="Dr">Debit (Dr)</option>
                <option value="Cr">Credit (Cr)</option>
              </select>
              <p className="mt-1 text-xs text-gray-500">
                Optional field - leave empty if not applicable
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Opening Balance
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  value={formData.OpeningBalance}
                  onChange={(e) =>
                    setFormData({ ...formData, OpeningBalance: e.target.value })
                  }
                  className="mt-1 block w-2/3 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                  placeholder="0.00"
                />
                <select
                  value={formData.OpeningBalanceType}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      OpeningBalanceType: e.target.value,
                    })
                  }
                  className="mt-1 block w-1/3 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                >
                  <option value="Dr">Debit (Dr)</option>
                  <option value="Cr">Credit (Cr)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                rows="2"
                value={formData.Description}
                onChange={(e) =>
                  setFormData({ ...formData, Description: e.target.value })
                }
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                placeholder="Optional description"
              />
            </div>
          </>
        );

      default:
        return null;
    }
  };

  if (loading && activeTab !== "tree") {
    return <div className="text-center py-10">Loading...</div>;
  }
  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Chart of Accounts Hierarchy
          </h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage Main Groups, Sub-Main Groups, Groups, Sub-Groups, and Ledgers
            for your chart of accounts
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          {activeTab !== "tree" && (
            <button
              onClick={async () => {
                resetForm();
                await fetchParentDataForForm();
                setShowModal(true);
              }}
              className="inline-flex items-center justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
            >
              <PlusIcon className="h-4 w-4 mr-2" />
              Add New {tabs.find((t) => t.id === activeTab)?.name.slice(0, -1)}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mt-6">
        <nav className="-mb-px flex space-x-8 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={` 
                whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm 
                ${
                  activeTab === tab.id
                    ? "border-indigo-500 text-indigo-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                } 
              `}
            >
              {tab.name}
            </button>
          ))}
        </nav>
      </div>

      {/* Content */}
      <div className="mt-6 bg-white shadow rounded-lg overflow-hidden">
        {activeTab === "tree" ? (
          <div className="p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Complete Hierarchy Tree
            </h3>
            <div className="border rounded-lg p-4 bg-gray-50 max-h-[600px] overflow-y-auto">
              {hierarchyTree.length === 0 ? (
                <p className="text-center text-gray-500 py-8">
                  No hierarchy data available
                </p>
              ) : (
                renderHierarchyTree(hierarchyTree)
              )}
            </div>
          </div>
        ) : (
          renderTable()
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
              onClick={() => setShowModal(false)}
            ></div>
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <form onSubmit={handleSubmit}>
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-medium text-gray-900">
                      {editingId ? "Edit" : "Add New"}{" "}
                      {tabs.find((t) => t.id === activeTab)?.name.slice(0, -1)}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="text-gray-400 hover:text-gray-500"
                    >
                      <XMarkIcon className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                    {renderForm()}
                    <div>
                      <label className="flex items-center">
                        <input
                          type="checkbox"
                          checked={formData.IsActive === 1}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              IsActive: e.target.checked ? 1 : 0,
                            })
                          }
                          className="rounded border-gray-300 text-indigo-600 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                        />
                        <span className="ml-2 text-sm text-gray-700">
                          Active
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
                <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                  <button
                    type="submit"
                    className="inline-flex w-full justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    {editingId ? "Update" : "Create"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
              onClick={() => setShowDeleteModal(false)}
            ></div>
            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full bg-red-100 sm:mx-0 sm:h-10 sm:w-10">
                    <TrashIcon className="h-6 w-6 text-red-600" />
                  </div>
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
                    <h3 className="text-lg font-medium text-gray-900">
                      Confirm Delete
                    </h3>
                    <div className="mt-2">
                      <p className="text-sm text-gray-500">
                        Are you sure you want to delete this item? This action
                        cannot be undone.
                      </p>
                      {selectedItem &&
                        (selectedItem.subMains?.length > 0 ||
                          selectedItem.groups?.length > 0 ||
                          selectedItem.subgroups?.length > 0 ||
                          selectedItem.ledgers?.length > 0) && (
                          <p className="mt-2 text-sm text-red-600">
                            Warning: This item has children. Deleting it may
                            affect dependent items.
                          </p>
                        )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  onClick={handleDelete}
                  className="inline-flex w-full justify-center rounded-md border border-transparent bg-red-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Delete
                </button>
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GroupHierarchy;
