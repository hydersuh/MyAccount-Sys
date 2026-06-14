import React, { useState, useEffect } from "react";
import api from "../api/client";
import toast from "react-hot-toast";
import {
  BuildingOfficeIcon,
  MapPinIcon,
  PhoneIcon,
  EnvelopeIcon,
  GlobeAltIcon,
  CurrencyDollarIcon,
  CreditCardIcon,
  DocumentTextIcon,
  PhotoIcon,
  XMarkIcon,
  CheckIcon,
  PencilIcon,
} from "@heroicons/react/24/outline";

function CompanySettings() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const [logoPreview, setLogoPreview] = useState(null);
  const [logoFile, setLogoFile] = useState(null);

  const tabs = [
    { id: "general", name: "General Information", icon: BuildingOfficeIcon },
    { id: "address", name: "Address & Contact", icon: MapPinIcon },
    { id: "tax", name: "Tax & Registration", icon: DocumentTextIcon },
    { id: "bank", name: "Bank Details", icon: CreditCardIcon },
    { id: "invoice", name: "Invoice Settings", icon: DocumentTextIcon },
    { id: "branding", name: "Branding", icon: PhotoIcon },
  ];

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await api.get("/company/settings");
      // Convert camelCase from API to PascalCase for the form
      const mappedData = mapCamelToPascal(response.data);
      setSettings(mappedData);
      if (response.data.logoUrl) {
        setLogoPreview(response.data.logoUrl);
      }
    } catch (error) {
      console.error("Error fetching settings:", error);
      toast.error("Failed to load company settings");
    } finally {
      setLoading(false);
    }
  };

  // Convert camelCase (API) to PascalCase (Form)
  const mapCamelToPascal = (data) => {
    if (!data) return {};
    return {
      CompanyName: data.companyName || "",
      LegalName: data.legalName || "",
      Website: data.website || "",
      Email: data.email || "",
      Phone: data.phone || "",
      Mobile: data.mobile || "",
      AddressLine1: data.addressLine1 || "",
      AddressLine2: data.addressLine2 || "",
      City: data.city || "",
      State: data.state || "",
      PostalCode: data.postalCode || "",
      Country: data.country || "India",
      GSTIN: data.gstin || "",
      PAN: data.pan || "",
      TaxID: data.taxId || "",
      RegistrationNumber: data.registrationNumber || "",
      CIN: data.cin || "",
      FinancialYearStart: data.financialYearStart || "04-01",
      BankName: data.bankName || "",
      BankAccountNumber: data.bankAccountNumber || "",
      BankIFSC: data.bankIfsc || "",
      BankBranch: data.bankBranch || "",
      UPIVPA: data.upiVpa || "",
      InvoicePrefix: data.invoicePrefix || "INV",
      InvoiceStartingNumber: data.invoiceStartingNumber || 1,
      CurrencyCode: data.currencyCode || "INR",
      CurrencySymbol: data.currencySymbol || "₹",
      DateFormat: data.dateFormat || "DD/MM/YYYY",
      Language: data.language || "en",
      TermsAndConditions: data.termsAndConditions || "",
      FooterText: data.footerText || "",
      Timezone: data.timezone || "Asia/Kolkata",
    };
  };

  // Convert PascalCase (Form) to camelCase (API)
  const mapPascalToCamel = (data) => {
    return {
      companyName: data.CompanyName,
      legalName: data.LegalName,
      website: data.Website,
      email: data.Email,
      phone: data.Phone,
      mobile: data.Mobile,
      addressLine1: data.AddressLine1,
      addressLine2: data.AddressLine2,
      city: data.City,
      state: data.State,
      postalCode: data.PostalCode,
      country: data.Country,
      gstin: data.GSTIN,
      pan: data.PAN,
      taxId: data.TaxID,
      registrationNumber: data.RegistrationNumber,
      cin: data.CIN,
      financialYearStart: data.FinancialYearStart,
      bankName: data.BankName,
      bankAccountNumber: data.BankAccountNumber,
      bankIfsc: data.BankIFSC,
      bankBranch: data.BankBranch,
      upiVpa: data.UPIVPA,
      invoicePrefix: data.InvoicePrefix,
      invoiceStartingNumber: data.InvoiceStartingNumber,
      currencyCode: data.CurrencyCode,
      currencySymbol: data.CurrencySymbol,
      dateFormat: data.DateFormat,
      language: data.Language,
      termsAndConditions: data.TermsAndConditions,
      footerText: data.FooterText,
      timezone: data.Timezone,
    };
  };

  const handleSave = async () => {
    // Validate required fields
    if (!settings?.CompanyName?.trim()) {
      toast.error("Company name is required");
      return;
    }

    if (!settings?.Email?.trim()) {
      toast.error("Email is required");
      return;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (settings.Email && !emailRegex.test(settings.Email)) {
      toast.error("Please enter a valid email address");
      return;
    }

    setSaving(true);
    try {
      // Convert to camelCase for API
      const apiData = mapPascalToCamel(settings);

      console.log("Sending to API:", apiData); // Debug log

      const response = await api.put("/company/settings", apiData);

      toast.success("Company settings saved successfully");

      // Upload logo if selected
      if (logoFile) {
        const formData = new FormData();
        formData.append("logo", logoFile);
        await api.post("/company/upload-logo", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success("Logo uploaded successfully");
        setLogoFile(null);
      }
    } catch (error) {
      console.error("Save error:", error);
      // Show detailed error message
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Failed to save settings";
      toast.error(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Logo size must be less than 5MB");
        return;
      }
      const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/gif",
        "image/webp",
      ];
      if (!allowedTypes.includes(file.type)) {
        toast.error("Please upload a valid image file (JPEG, PNG, GIF, WEBP)");
        return;
      }
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const updateField = (field, value) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Company Settings
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your company information, tax details, and invoice settings
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
          >
            {saving ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Saving...
              </>
            ) : (
              <>
                <CheckIcon className="h-4 w-4 mr-2" />
                Save Changes
              </>
            )}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                group inline-flex items-center py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap
                ${
                  activeTab === tab.id
                    ? "border-indigo-500 text-indigo-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }
              `}
            >
              <tab.icon
                className={`h-5 w-5 mr-2 ${activeTab === tab.id ? "text-indigo-500" : "text-gray-400"}`}
              />
              {tab.name}
            </button>
          ))}
        </nav>
      </div>

      {/* Content */}
      <div className="bg-white shadow rounded-lg">
        <div className="p-6">
          {/* General Information Tab */}
          {activeTab === "general" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    value={settings?.CompanyName || ""}
                    onChange={(e) => updateField("CompanyName", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Enter company name"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Legal Name
                  </label>
                  <input
                    type="text"
                    value={settings?.LegalName || ""}
                    onChange={(e) => updateField("LegalName", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Enter legal name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Website
                  </label>
                  <input
                    type="url"
                    value={settings?.Website || ""}
                    onChange={(e) => updateField("Website", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="https://example.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={settings?.Email || ""}
                    onChange={(e) => updateField("Email", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="contact@example.com"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={settings?.Phone || ""}
                    onChange={(e) => updateField("Phone", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="+91 1234567890"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Mobile
                  </label>
                  <input
                    type="tel"
                    value={settings?.Mobile || ""}
                    onChange={(e) => updateField("Mobile", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="+91 9876543210"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Address & Contact Tab */}
          {activeTab === "address" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Address Line 1
                  </label>
                  <input
                    type="text"
                    value={settings?.AddressLine1 || ""}
                    onChange={(e) =>
                      updateField("AddressLine1", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Street address"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Address Line 2
                  </label>
                  <input
                    type="text"
                    value={settings?.AddressLine2 || ""}
                    onChange={(e) =>
                      updateField("AddressLine2", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Apartment, suite, unit, etc."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    City
                  </label>
                  <input
                    type="text"
                    value={settings?.City || ""}
                    onChange={(e) => updateField("City", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="City"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    State
                  </label>
                  <input
                    type="text"
                    value={settings?.State || ""}
                    onChange={(e) => updateField("State", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="State"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    value={settings?.PostalCode || ""}
                    onChange={(e) => updateField("PostalCode", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Postal code"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Country
                  </label>
                  <input
                    type="text"
                    value={settings?.Country || "India"}
                    onChange={(e) => updateField("Country", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Country"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Tax & Registration Tab */}
          {activeTab === "tax" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    GSTIN
                  </label>
                  <input
                    type="text"
                    value={settings?.GSTIN || ""}
                    onChange={(e) =>
                      updateField("GSTIN", e.target.value.toUpperCase())
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="22AAAAA0000A1Z"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    15-digit GST identification number
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    PAN
                  </label>
                  <input
                    type="text"
                    value={settings?.PAN || ""}
                    onChange={(e) =>
                      updateField("PAN", e.target.value.toUpperCase())
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="AAAAA0000A"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Tax ID / VAT Number
                  </label>
                  <input
                    type="text"
                    value={settings?.TaxID || ""}
                    onChange={(e) => updateField("TaxID", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Tax identification number"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Registration Number
                  </label>
                  <input
                    type="text"
                    value={settings?.RegistrationNumber || ""}
                    onChange={(e) =>
                      updateField("RegistrationNumber", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Company registration number"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    CIN (Company Identification Number)
                  </label>
                  <input
                    type="text"
                    value={settings?.CIN || ""}
                    onChange={(e) =>
                      updateField("CIN", e.target.value.toUpperCase())
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="U12345XX2024PTC123456"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Financial Year Start
                  </label>
                  <select
                    value={settings?.FinancialYearStart || "04-01"}
                    onChange={(e) =>
                      updateField("FinancialYearStart", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                  >
                    <option value="01-01">January 1</option>
                    <option value="04-01">April 1 (India)</option>
                    <option value="07-01">July 1</option>
                    <option value="10-01">October 1</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Bank Details Tab */}
          {activeTab === "bank" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={settings?.BankName || ""}
                    onChange={(e) => updateField("BankName", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Bank name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Account Number
                  </label>
                  <input
                    type="text"
                    value={settings?.BankAccountNumber || ""}
                    onChange={(e) =>
                      updateField("BankAccountNumber", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Account number"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    value={settings?.BankIFSC || ""}
                    onChange={(e) =>
                      updateField("BankIFSC", e.target.value.toUpperCase())
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="IFSC code"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Bank Branch
                  </label>
                  <input
                    type="text"
                    value={settings?.BankBranch || ""}
                    onChange={(e) => updateField("BankBranch", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Branch name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    UPI ID / VPA
                  </label>
                  <input
                    type="text"
                    value={settings?.UPIVPA || ""}
                    onChange={(e) => updateField("UPIVPA", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="company@bankname"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Invoice Settings Tab */}
          {activeTab === "invoice" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Invoice Prefix
                  </label>
                  <input
                    type="text"
                    value={settings?.InvoicePrefix || "INV"}
                    onChange={(e) =>
                      updateField("InvoicePrefix", e.target.value.toUpperCase())
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="INV"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Starting Invoice Number
                  </label>
                  <input
                    type="number"
                    value={settings?.InvoiceStartingNumber || 1}
                    onChange={(e) =>
                      updateField(
                        "InvoiceStartingNumber",
                        parseInt(e.target.value) || 1,
                      )
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Currency Code
                  </label>
                  <select
                    value={settings?.CurrencyCode || "INR"}
                    onChange={(e) =>
                      updateField("CurrencyCode", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                  >
                    <option value="INR">Indian Rupee (INR)</option>
                    <option value="USD">US Dollar (USD)</option>
                    <option value="EUR">Euro (EUR)</option>
                    <option value="GBP">British Pound (GBP)</option>
                    <option value="AED">Dirham (AED)</option>
                    <option value="SAR">Riyal (SAR)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Currency Symbol
                  </label>
                  <input
                    type="text"
                    value={settings?.CurrencySymbol || "₹"}
                    onChange={(e) =>
                      updateField("CurrencySymbol", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="₹"
                    maxLength="5"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Date Format
                  </label>
                  <select
                    value={settings?.DateFormat || "DD/MM/YYYY"}
                    onChange={(e) => updateField("DateFormat", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    <option value="DD-MM-YYYY">DD-MM-YYYY</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Language
                  </label>
                  <select
                    value={settings?.Language || "en"}
                    onChange={(e) => updateField("Language", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                    <option value="ta">Tamil</option>
                    <option value="te">Telugu</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Terms & Conditions
                  </label>
                  <textarea
                    rows="4"
                    value={settings?.TermsAndConditions || ""}
                    onChange={(e) =>
                      updateField("TermsAndConditions", e.target.value)
                    }
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Payment terms, delivery terms, etc."
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Footer Text
                  </label>
                  <textarea
                    rows="2"
                    value={settings?.FooterText || ""}
                    onChange={(e) => updateField("FooterText", e.target.value)}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                    placeholder="Thank you for your business!"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Branding Tab */}
          {activeTab === "branding" && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Company Logo
                </label>
                <div className="flex items-center gap-6">
                  {logoPreview ? (
                    <div className="relative">
                      <img
                        src={logoPreview}
                        alt="Company Logo"
                        className="h-24 w-24 object-contain border rounded-lg p-1 bg-white"
                      />
                      <button
                        onClick={() => {
                          setLogoPreview(null);
                          setLogoFile(null);
                          updateField("Logo", null);
                        }}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                      >
                        <XMarkIcon className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="h-24 w-24 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center bg-gray-50">
                      <BuildingOfficeIcon className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                  <label className="cursor-pointer inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                    <PhotoIcon className="h-4 w-4 mr-2" />
                    Upload Logo
                    <input
                      type="file"
                      className="hidden"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      onChange={handleLogoChange}
                    />
                  </label>
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  Recommended size: 200x200px. Max size: 5MB. Formats: JPEG,
                  PNG, GIF, WEBP
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Timezone
                </label>
                <select
                  value={settings?.Timezone || "Asia/Kolkata"}
                  onChange={(e) => updateField("Timezone", e.target.value)}
                  className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                >
                  <option value="Asia/Kolkata">
                    India Standard Time (IST)
                  </option>
                  <option value="America/New_York">Eastern Time (ET)</option>
                  <option value="America/Los_Angeles">Pacific Time (PT)</option>
                  <option value="Europe/London">London (GMT)</option>
                  <option value="Asia/Dubai">Dubai (GST)</option>
                  <option value="Asia/Singapore">Singapore (SGT)</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Preview Card */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          Business Card Preview
        </h3>
        <div className="border rounded-lg p-4 bg-gradient-to-r from-indigo-50 to-white">
          <div className="flex items-start gap-4">
            {logoPreview && (
              <img
                src={logoPreview}
                alt="Logo"
                className="h-16 w-16 object-contain"
              />
            )}
            <div className="flex-1">
              <h2 className="text-xl font-bold text-gray-900">
                {settings?.CompanyName || "Your Company Name"}
              </h2>
              {settings?.LegalName && (
                <p className="text-sm text-gray-500">{settings.LegalName}</p>
              )}
              <div className="mt-2 text-sm text-gray-600 space-y-1">
                {(settings?.AddressLine1 || settings?.AddressLine2) && (
                  <p className="flex items-center gap-2">
                    <MapPinIcon className="h-4 w-4 text-gray-400" />
                    {[
                      settings.AddressLine1,
                      settings.AddressLine2,
                      settings.City,
                      settings.State,
                      settings.PostalCode,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                )}
                {settings?.Phone && (
                  <p className="flex items-center gap-2">
                    <PhoneIcon className="h-4 w-4 text-gray-400" />
                    {settings.Phone}
                  </p>
                )}
                {settings?.Email && (
                  <p className="flex items-center gap-2">
                    <EnvelopeIcon className="h-4 w-4 text-gray-400" />
                    {settings.Email}
                  </p>
                )}
                {settings?.Website && (
                  <p className="flex items-center gap-2">
                    <GlobeAltIcon className="h-4 w-4 text-gray-400" />
                    {settings.Website}
                  </p>
                )}
              </div>
              <div className="mt-2 pt-2 border-t border-gray-200">
                <div className="flex gap-4 text-xs">
                  {settings?.GSTIN && (
                    <span>
                      <strong>GST:</strong> {settings.GSTIN}
                    </span>
                  )}
                  {settings?.PAN && (
                    <span>
                      <strong>PAN:</strong> {settings.PAN}
                    </span>
                  )}
                  {settings?.BankName && (
                    <span>
                      <strong>Bank:</strong> {settings.BankName}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CompanySettings;
