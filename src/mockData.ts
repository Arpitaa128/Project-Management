import { User, Client, Project, TimesheetEntry, ProjectActivity, AttendanceRecord, LeaveApplication } from './types';

// Mock users based on the mockups and user requirements
// User requested: arpitapatil216@gmail.com with password @Arpita123
// User requested: raju.more@nabitspl.com, raju.more@kaninfos.com, and imran.khan@nabitspl.com with admin passwords
export const initialUsers: User[] = [
  {
    id: 'user_arpita',
    name: 'Arpita Patil',
    email: 'arpitapatil216@gmail.com',
    password: '@Arpita123',
    role: 'ADMIN',
    title: 'Chief Operations & Platform Administrator',
    department: 'Executive Management',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 234-5678',
    joinDate: '10 Jan 2022'
  },
  {
    id: 'user_raju',
    name: 'Raju More',
    email: 'raju.more@nabitspl.com',
    password: 'Admin456',
    role: 'ADMIN',
    title: 'Operations & Delivery Administrator',
    department: 'Engineering Management',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 310-4488',
    joinDate: '15 Mar 2023'
  },
  {
    id: 'user_raju_kaninfos',
    name: 'Raju More',
    email: 'raju.more@kaninfos.com',
    password: 'Admin456',
    role: 'ADMIN',
    title: 'Operations & Delivery Administrator',
    department: 'Engineering Management',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 310-4488',
    joinDate: '15 Mar 2023'
  },
  {
    id: 'user_imran',
    name: 'Imran Khan',
    email: 'imran.khan@nabitspl.com',
    password: 'Admin890',
    role: 'ADMIN',
    title: 'System Administrator',
    department: 'Administration',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 412-8890',
    joinDate: '23 Nov 2026'
  },
  {
    id: 'user_priya',
    name: 'Priya Sharma',
    email: 'priya.sharma@quikchex.com',
    password: '@Priya123',
    role: 'PROJECT_MANAGER',
    title: 'Senior Project Manager',
    department: 'Engineering & Delivery',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 345-6789',
    joinDate: '15 Feb 2023'
  },
  {
    id: 'user_rahul',
    name: 'Rahul Mehta',
    email: 'rahul.mehta@quikchex.com',
    password: '@Rahul123',
    role: 'EMPLOYEE',
    title: 'Data Engineer',
    department: 'Data Analytics',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 456-7890',
    joinDate: '01 Jan 2024'
  },
  {
    id: 'user_amit',
    name: 'Amit Patel',
    email: 'amit.patel@quikchex.com',
    password: '@Amit123',
    role: 'EMPLOYEE',
    title: 'BI Analyst',
    department: 'Data Analytics',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 567-8901',
    joinDate: '12 Aug 2023'
  },
  {
    id: 'user_neha',
    name: 'Neha Singh',
    email: 'neha.singh@quikchex.com',
    password: '@Neha123',
    role: 'EMPLOYEE',
    title: 'ETL Developer',
    department: 'Data Engineering',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 678-9012',
    joinDate: '20 Sep 2023'
  },
  {
    id: 'user_sarah',
    name: 'Sarah Wilson',
    email: 'sarah.wilson@quikchex.com',
    password: '@Sarah123',
    role: 'PROJECT_MANAGER',
    title: 'Technical Delivery Lead',
    department: 'Platform Architecture',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 789-0123',
    joinDate: '05 Mar 2022'
  },
  {
    id: 'user_ananya',
    name: 'Ananya Shah',
    email: 'ananya.shah@quikchex.com',
    password: '@Ananya123',
    role: 'EMPLOYEE',
    title: 'BI Developer',
    department: 'BI & Reporting',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 890-1234',
    joinDate: '10 Nov 2023'
  },
  {
    id: 'user_arjun',
    name: 'Arjun Patel',
    email: 'arjun.patel@quikchex.com',
    password: '@Arjun123',
    role: 'EMPLOYEE',
    title: 'QA Engineer',
    department: 'Quality Assurance',
    avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80',
    status: 'Active',
    phone: '+1 (555) 901-2345',
    joinDate: '18 Jan 2024'
  }
];

export const initialClients: Client[] = [
  { id: 'client_1', name: 'Global Finance Ltd', industry: 'Financial Services', contactPerson: 'Mark Johnson', email: 'mark.j@globalfinance.com', phone: '+1 800-456-7890', status: 'Active' },
  { id: 'client_2', name: 'ABC Corp', industry: 'Retail & Analytics', contactPerson: 'David Miller', email: 'dmiller@abccorp.com', phone: '+1 800-123-4567', status: 'Active' },
  { id: 'client_3', name: 'TechVision', industry: 'Cloud Technology', contactPerson: 'Elena Rostova', email: 'elena@techvision.io', phone: '+1 800-888-9900', status: 'Active' },
  { id: 'client_4', name: 'Internal', industry: 'HRMS Development', contactPerson: 'Arpita Patil', email: 'arpitapatil216@gmail.com', phone: '+1 800-111-2222', status: 'Active' }
];

export const initialProjects: Project[] = [
  {
    id: 'proj_qlik',
    name: 'Qlik Implementation',
    client: 'Global Finance Ltd',
    clientId: 'client_1',
    projectManagerId: 'user_sarah',
    projectManagerName: 'Sarah Wilson',
    projectManagerAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    description: 'Implementation of Qlik Sense and Qlik Replicate to enable real-time data integration and analytics for Global Finance Ltd. This project includes setup, data migration, dashboard development and user training.',
    startDate: '15 Mar 2024',
    endDate: '30 Sep 2024',
    priority: 'High',
    status: 'Active',
    allocationPercentage: 30,
    progress: 45,
    technologies: ['Qlik Sense', 'Qlik Replicate', 'Talend', 'Snowflake'],
    clientContact: 'Mark Johnson',
    teamMembers: [
      { employeeId: 'user_sarah', name: 'Sarah Wilson', email: 'sarah.wilson@quikchex.com', role: 'Project Manager', allocationPercentage: 50, avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_rahul', name: 'Rahul Mehta', email: 'rahul.mehta@quikchex.com', role: 'Data Consultant', allocationPercentage: 30, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_priya', name: 'Priya Sharma', email: 'priya.sharma@quikchex.com', role: 'Qlik Developer', allocationPercentage: 100, avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_amit', name: 'Amit Patel', email: 'amit.patel@quikchex.com', role: 'BI Analyst', allocationPercentage: 75, avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_neha', name: 'Neha Singh', email: 'neha.singh@quikchex.com', role: 'ETL Developer', allocationPercentage: 50, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80' }
    ],
    milestones: [
      { id: 'm1', projectId: 'proj_qlik', milestoneNumber: 'M1', name: 'Project Kickoff', description: 'Project initiation, stakeholder alignment and requirement sign-off', startDate: '15 Mar 2024', dueDate: '15 Mar 2024', status: 'Completed', progress: 100, ownerId: 'user_rahul', ownerName: 'Rahul Mehta', ownerAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' },
      { id: 'm2', projectId: 'proj_qlik', milestoneNumber: 'M2', name: 'Environment Setup', description: 'Provisioning of infrastructure, installation and configuration', startDate: '16 Mar 2024', dueDate: '30 Mar 2024', status: 'Completed', progress: 100, ownerId: 'user_amit', ownerName: 'Amit Patel', ownerAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80' },
      { id: 'm3', projectId: 'proj_qlik', milestoneNumber: 'M3', name: 'Data Migration', description: 'Setup and execute Qlik Replicate for initial load and incremental sync', startDate: '01 Apr 2024', dueDate: '30 Jun 2024', status: 'In Progress', progress: 60, ownerId: 'user_priya', ownerName: 'Priya Sharma', ownerAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80' },
      { id: 'm4', projectId: 'proj_qlik', milestoneNumber: 'M4', name: 'Dashboard Development', description: 'Develop analytics dashboards in Qlik Sense', startDate: '01 Jul 2024', dueDate: '31 Aug 2024', status: 'In Progress', progress: 40, ownerId: 'user_neha', ownerName: 'Neha Singh', ownerAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80' },
      { id: 'm5', projectId: 'proj_qlik', milestoneNumber: 'M5', name: 'UAT & Training', description: 'User acceptance testing, issue resolution and training', startDate: '01 Sep 2024', dueDate: '15 Sep 2024', status: 'Not Started', progress: 0, ownerId: 'user_sarah', ownerName: 'Sarah Wilson', ownerAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80' },
      { id: 'm6', projectId: 'proj_qlik', milestoneNumber: 'M6', name: 'Go Live', description: 'Production deployment and hypercare support', startDate: '16 Sep 2024', dueDate: '30 Sep 2024', status: 'Not Started', progress: 0, ownerId: 'user_rahul', ownerName: 'Rahul Mehta', ownerAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' }
    ],
    tasks: [
      {
        id: 'QLK-1234',
        projectId: 'proj_qlik',
        milestoneId: 'm3',
        name: 'Configure CDC jobs for SAP',
        description: 'Configure and schedule CDC jobs for SAP ECC to Snowflake using Qlik Replicate. Include initial load and incremental sync. Ensure data validation and error handling. Coordinate with Basis team for SAP access and testing in UAT before moving to production.',
        type: 'Development',
        priority: 'High',
        assignedToId: 'user_rahul',
        assignedToName: 'Rahul Mehta',
        assignedToAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        startDate: '15 Mar 2024',
        dueDate: '20 May 2024',
        status: 'In Progress',
        progress: 70,
        estimatedHours: 16,
        loggedHours: 11.2,
        labels: ['SAP', 'CDC', 'Snowflake', 'Backend'],
        subtasks: [
          { id: 'sub_1', name: 'Set up SAP source connection', assigneeName: 'Amit Patel', assigneeAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80', dueDate: '25 Mar 2024', status: 'Completed' },
          { id: 'sub_2', name: 'Configure initial load', assigneeName: 'Rahul Mehta', assigneeAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80', dueDate: '10 Apr 2024', status: 'In Progress' },
          { id: 'sub_3', name: 'Enable incremental sync & monitoring', assigneeName: 'Neha Singh', assigneeAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80', dueDate: '30 Apr 2024', status: 'Not Started' }
        ],
        comments: [
          { id: 'c1', userId: 'user_priya', userName: 'Priya Sharma', userRole: 'Qlik Developer', userAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80', text: 'Initial load completed in UAT. Data validation in progress. Will share the report by EOD.', timestamp: '2 hours ago', likes: 1 },
          { id: 'c2', userId: 'user_sarah', userName: 'Sarah Wilson', userRole: 'Project Manager', userAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80', text: 'Please update the data mapping document.', timestamp: 'Yesterday, 11:20 AM' }
        ]
      },
      {
        id: 'QLK-1235',
        projectId: 'proj_qlik',
        milestoneId: 'm3',
        name: 'Data validation and testing',
        description: 'Verify parity between SAP source tables and Snowflake target warehouse tables after replication.',
        type: 'Testing',
        priority: 'Medium',
        assignedToId: 'user_priya',
        assignedToName: 'Priya Sharma',
        assignedToAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
        startDate: '18 Mar 2024',
        dueDate: '22 May 2024',
        status: 'Completed',
        progress: 100,
        estimatedHours: 20,
        loggedHours: 18.5,
        labels: ['Testing', 'Snowflake', 'QA']
      },
      {
        id: 'QLK-1236',
        projectId: 'proj_qlik',
        milestoneId: 'm4',
        name: 'Create Qlik Sense dashboards',
        description: 'Design executive summary dashboards with cross-filtering for regional revenue and cost metrics.',
        type: 'Development',
        priority: 'High',
        assignedToId: 'user_amit',
        assignedToName: 'Amit Patel',
        assignedToAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
        startDate: '01 Apr 2024',
        dueDate: '25 May 2024',
        status: 'In Progress',
        progress: 50,
        estimatedHours: 32,
        loggedHours: 16,
        labels: ['BI', 'Qlik Sense', 'Frontend']
      },
      {
        id: 'QLK-1237',
        projectId: 'proj_qlik',
        milestoneId: 'm3',
        name: 'Performance tuning',
        description: 'Optimize CDC pipeline network buffers to prevent high latency on peak hours.',
        type: 'Optimization',
        priority: 'Low',
        assignedToId: 'user_neha',
        assignedToName: 'Neha Singh',
        assignedToAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        startDate: '10 Apr 2024',
        dueDate: '28 May 2024',
        status: 'In Progress',
        progress: 40,
        estimatedHours: 15,
        loggedHours: 6,
        labels: ['Performance', 'Tuning']
      },
      {
        id: 'QLK-1238',
        projectId: 'proj_qlik',
        milestoneId: 'm2',
        name: 'Documentation',
        description: 'Prepare complete technical architecture specification and runbooks.',
        type: 'Documentation',
        priority: 'Medium',
        assignedToId: 'user_sarah',
        assignedToName: 'Sarah Wilson',
        assignedToAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
        startDate: '15 Apr 2024',
        dueDate: '30 May 2024',
        status: 'Planned',
        progress: 0,
        estimatedHours: 12,
        loggedHours: 0,
        labels: ['Docs', 'Architecture']
      },
      {
        id: 'QLK-1239',
        projectId: 'proj_qlik',
        milestoneId: 'm5',
        name: 'UAT support',
        description: 'Assist business analysts during UAT test cycles and log defect triage.',
        type: 'Support',
        priority: 'High',
        assignedToId: 'user_rahul',
        assignedToName: 'Rahul Mehta',
        assignedToAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        startDate: '01 May 2024',
        dueDate: '05 Jun 2024',
        status: 'Planned',
        progress: 0,
        estimatedHours: 24,
        loggedHours: 0,
        labels: ['Support', 'UAT']
      },
      {
        id: 'QLK-1240',
        projectId: 'proj_qlik',
        milestoneId: 'm5',
        name: 'Client training sessions',
        description: 'Conduct 3 sessions on self-serve dashboard reporting for finance team.',
        type: 'Training',
        priority: 'Medium',
        assignedToId: 'user_priya',
        assignedToName: 'Priya Sharma',
        assignedToAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
        startDate: '10 May 2024',
        dueDate: '12 Jun 2024',
        status: 'Planned',
        progress: 0,
        estimatedHours: 10,
        loggedHours: 0,
        labels: ['Training']
      },
      {
        id: 'QLK-1241',
        projectId: 'proj_qlik',
        milestoneId: 'm6',
        name: 'Go-Live preparation',
        description: 'Finalize cutover plan, rollback mechanisms and SLA agreements.',
        type: 'Deployment',
        priority: 'High',
        assignedToId: 'user_amit',
        assignedToName: 'Amit Patel',
        assignedToAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
        startDate: '20 May 2024',
        dueDate: '15 Jun 2024',
        status: 'Overdue',
        progress: 20,
        estimatedHours: 16,
        loggedHours: 4,
        labels: ['Deployment', 'Cutover']
      },
      {
        id: 'QLK-1242',
        projectId: 'proj_qlik',
        milestoneId: 'm6',
        name: 'Post Go-Live support',
        description: 'Two weeks of 24/7 hypercare support for replication pipeline.',
        type: 'Support',
        priority: 'Low',
        assignedToId: 'user_neha',
        assignedToName: 'Neha Singh',
        assignedToAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        startDate: '01 Jun 2024',
        dueDate: '30 Jun 2024',
        status: 'Planned',
        progress: 0,
        estimatedHours: 40,
        loggedHours: 0,
        labels: ['Support', 'Hypercare']
      },
      {
        id: 'QLK-1243',
        projectId: 'proj_qlik',
        milestoneId: 'm6',
        name: 'Project closure report',
        description: 'Collate KPIs, lessons learned, and deliver formal sign-off dossier.',
        type: 'Documentation',
        priority: 'Low',
        assignedToId: 'user_sarah',
        assignedToName: 'Sarah Wilson',
        assignedToAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
        startDate: '15 Sep 2024',
        dueDate: '30 Sep 2024',
        status: 'Planned',
        progress: 0,
        estimatedHours: 8,
        loggedHours: 0,
        labels: ['Closure', 'Docs']
      }
    ],
    documents: [
      { id: 'doc_1', projectId: 'proj_qlik', name: 'Project Plan v1.0.pdf', type: 'PDF', size: '2.4 MB', uploadedById: 'user_rahul', uploadedByName: 'Rahul Mehta', uploadedDate: '15 Mar 2024', folder: 'Project Initiation' },
      { id: 'doc_2', projectId: 'proj_qlik', name: 'Milestone Tracker.xlsx', type: 'XLSX', size: '1.1 MB', uploadedById: 'user_priya', uploadedByName: 'Priya Sharma', uploadedDate: '16 Mar 2024', folder: 'Requirements' },
      { id: 'doc_3', projectId: 'proj_qlik', name: 'Architecture Diagram.docx', type: 'DOCX', size: '3.2 MB', uploadedById: 'user_amit', uploadedByName: 'Amit Patel', uploadedDate: '20 Mar 2024', folder: 'Design & Architecture' },
      { id: 'doc_4', projectId: 'proj_qlik', name: 'UAT Test Cases.pdf', type: 'PDF', size: '1.5 MB', uploadedById: 'user_neha', uploadedByName: 'Neha Singh', uploadedDate: '10 Apr 2024', folder: 'Test Cases' },
      { id: 'doc_5', projectId: 'proj_qlik', name: 'Training Plan.pptx', type: 'PPTX', size: '12.8 MB', uploadedById: 'user_sarah', uploadedByName: 'Sarah Wilson', uploadedDate: '01 Sep 2024', folder: 'Training' },
      { id: 'doc_6', projectId: 'proj_qlik', name: 'Source Scripts.zip', type: 'ZIP', size: '5.6 MB', uploadedById: 'user_rahul', uploadedByName: 'Rahul Mehta', uploadedDate: '12 Apr 2024', folder: 'Configuration' }
    ]
  },
  {
    id: 'proj_data_mod',
    name: 'Data Modernization',
    client: 'ABC Corp',
    clientId: 'client_2',
    projectManagerId: 'user_priya',
    projectManagerName: 'Priya Sharma',
    projectManagerAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    description: 'Modernize analytics and automate data pipelines to power next-generation BI & Analytics Platform for ABC Corp.',
    startDate: '01 Jan 2024',
    endDate: '31 Dec 2024',
    priority: 'High',
    status: 'Active',
    allocationPercentage: 60,
    progress: 60,
    technologies: ['Apache Spark', 'Databricks', 'Airflow', 'Tableau'],
    teamMembers: [
      { employeeId: 'user_priya', name: 'Priya Sharma', email: 'priya.sharma@quikchex.com', role: 'Project Manager', allocationPercentage: 50, avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_rahul', name: 'Rahul Mehta', email: 'rahul.mehta@quikchex.com', role: 'Data Engineer', allocationPercentage: 60, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_ananya', name: 'Ananya Shah', email: 'ananya.shah@quikchex.com', role: 'BI Developer', allocationPercentage: 50, avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_arjun', name: 'Arjun Patel', email: 'arjun.patel@quikchex.com', role: 'QA Engineer', allocationPercentage: 40, avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80' }
    ],
    milestones: [
      { id: 'dm_m1', projectId: 'proj_data_mod', milestoneNumber: 'M1', name: 'Discovery & Design', dueDate: '12 Oct 2024', status: 'Completed', progress: 100 },
      { id: 'dm_m2', projectId: 'proj_data_mod', milestoneNumber: 'M2', name: 'Build & Integration', dueDate: '06 Nov 2024', status: 'In Progress', progress: 55 },
      { id: 'dm_m3', projectId: 'proj_data_mod', milestoneNumber: 'M3', name: 'UAT & Delivery', dueDate: '30 Nov 2024', status: 'Planned', progress: 0 }
    ],
    tasks: [
      {
        id: 'MOD-101',
        projectId: 'proj_data_mod',
        milestoneId: 'dm_m1',
        name: 'Gather requirements & data audit',
        description: 'Audit legacy schemas and compile functional pipeline specifications.',
        type: 'Analytics',
        priority: 'High',
        assignedToId: 'user_priya',
        assignedToName: 'Priya Sharma',
        assignedToAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
        startDate: '01 Jan 2024',
        dueDate: '08 Oct 2024',
        status: 'Completed',
        progress: 100,
        estimatedHours: 40,
        loggedHours: 42,
        labels: ['Requirements', 'Audit']
      },
      {
        id: 'MOD-102',
        projectId: 'proj_data_mod',
        milestoneId: 'dm_m1',
        name: 'Design dimensional data model',
        description: 'Construct Star schema for customer order analytics.',
        type: 'Design',
        priority: 'High',
        assignedToId: 'user_rahul',
        assignedToName: 'Rahul Mehta',
        assignedToAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        startDate: '10 Jan 2024',
        dueDate: '12 Oct 2024',
        status: 'Completed',
        progress: 100,
        estimatedHours: 30,
        loggedHours: 28,
        labels: ['Data Modeling', 'Star Schema']
      },
      {
        id: 'MOD-103',
        projectId: 'proj_data_mod',
        milestoneId: 'dm_m2',
        name: 'Develop ETL pipelines in PySpark',
        description: 'Extract incremental transactional records from RDS into Databricks lakehouse.',
        type: 'Development',
        priority: 'High',
        assignedToId: 'user_rahul',
        assignedToName: 'Rahul Mehta',
        assignedToAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        startDate: '15 Jan 2024',
        dueDate: '25 Oct 2024',
        status: 'In Progress',
        progress: 65,
        estimatedHours: 50,
        loggedHours: 35,
        labels: ['PySpark', 'Databricks']
      },
      {
        id: 'MOD-104',
        projectId: 'proj_data_mod',
        milestoneId: 'dm_m2',
        name: 'Build executive KPI dashboards',
        description: 'Build responsive executive dashboards with drill-downs.',
        type: 'Development',
        priority: 'Medium',
        assignedToId: 'user_ananya',
        assignedToName: 'Ananya Shah',
        assignedToAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
        startDate: '01 Feb 2024',
        dueDate: '06 Nov 2024',
        status: 'In Progress',
        progress: 45,
        estimatedHours: 35,
        loggedHours: 18,
        labels: ['Tableau', 'BI']
      },
      {
        id: 'MOD-105',
        projectId: 'proj_data_mod',
        milestoneId: 'dm_m3',
        name: 'Run acceptance testing & data quality benchmarks',
        description: 'Automated Great Expectations suite and regression tests.',
        type: 'Testing',
        priority: 'High',
        assignedToId: 'user_arjun',
        assignedToName: 'Arjun Patel',
        assignedToAvatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150&auto=format&fit=crop&q=80',
        startDate: '10 Feb 2024',
        dueDate: '30 Nov 2024',
        status: 'Planned',
        progress: 0,
        estimatedHours: 25,
        loggedHours: 0,
        labels: ['QA', 'Testing']
      }
    ]
  },
  {
    id: 'proj_data_int',
    name: 'Data Integration',
    client: 'TechVision',
    clientId: 'client_3',
    projectManagerId: 'user_sarah',
    projectManagerName: 'Sarah Wilson',
    projectManagerAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    description: 'Talend Migration and cloud warehouse harmonization for high-velocity streaming logs.',
    startDate: '01 Apr 2024',
    endDate: '30 Nov 2024',
    priority: 'Medium',
    status: 'Active',
    allocationPercentage: 20,
    progress: 30,
    teamMembers: [
      { employeeId: 'user_sarah', name: 'Sarah Wilson', email: 'sarah.wilson@quikchex.com', role: 'Project Manager', allocationPercentage: 30, avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_rahul', name: 'Rahul Mehta', email: 'rahul.mehta@quikchex.com', role: 'ETL Developer', allocationPercentage: 20, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_neha', name: 'Neha Singh', email: 'neha.singh@quikchex.com', role: 'Data Engineer', allocationPercentage: 50, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80' }
    ],
    milestones: [
      { id: 'di_m1', projectId: 'proj_data_int', milestoneNumber: 'M1', name: 'Talend Audit', dueDate: '15 May 2024', status: 'Completed', progress: 100 },
      { id: 'di_m2', projectId: 'proj_data_int', milestoneNumber: 'M2', name: 'ETL Job Migration', dueDate: '10 Jun 2024', status: 'At Risk', progress: 30 }
    ],
    tasks: [
      {
        id: 'INT-301',
        projectId: 'proj_data_int',
        name: 'Inventory Talend jobs',
        description: 'Document 140 legacy Talend jobs and dependencies.',
        type: 'Analytics',
        priority: 'High',
        assignedToId: 'user_rahul',
        assignedToName: 'Rahul Mehta',
        assignedToAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        startDate: '01 Apr 2024',
        dueDate: '30 May 2024',
        status: 'In Progress',
        progress: 75,
        estimatedHours: 20,
        loggedHours: 15,
        labels: ['Talend', 'Inventory']
      }
    ]
  },
  {
    id: 'proj_internal_tools',
    name: 'Internal Tools',
    client: 'Internal',
    clientId: 'client_4',
    projectManagerId: 'user_priya',
    projectManagerName: 'Priya Sharma',
    projectManagerAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    description: 'HRMS Enhancement & internal administrative portal feature upgrades.',
    startDate: '10 May 2024',
    endDate: '30 Jun 2024',
    priority: 'Low',
    status: 'On Hold',
    allocationPercentage: 10,
    progress: 15,
    teamMembers: [
      { employeeId: 'user_priya', name: 'Priya Sharma', email: 'priya.sharma@quikchex.com', role: 'Project Manager', allocationPercentage: 20, avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80' },
      { employeeId: 'user_rahul', name: 'Rahul Mehta', email: 'rahul.mehta@quikchex.com', role: 'Developer', allocationPercentage: 10, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' }
    ],
    milestones: [
      { id: 'it_m1', projectId: 'proj_internal_tools', milestoneNumber: 'M1', name: 'HRMS Module Release', dueDate: '30 Jun 2024', status: 'On Track', progress: 20 }
    ],
    tasks: [
      {
        id: 'IT-01',
        projectId: 'proj_internal_tools',
        name: 'HRMS module enhancement',
        description: 'Upgrade leave approval workflow and notifications.',
        type: 'Development',
        priority: 'Low',
        assignedToId: 'user_rahul',
        assignedToName: 'Rahul Mehta',
        assignedToAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        startDate: '10 May 2024',
        dueDate: '30 Jun 2024',
        status: 'Planned',
        progress: 10,
        estimatedHours: 20,
        loggedHours: 2,
        labels: ['HRMS', 'Internal']
      }
    ]
  }
];

export const initialTimesheets: TimesheetEntry[] = [
  { id: 'ts_1', userId: 'user_rahul', projectId: 'proj_data_mod', projectName: 'Data Modernization', clientName: 'ABC Corp', taskName: 'Code review & optimization', workDescription: 'Reviewed PySpark pipeline code and query execution plans', date: '2024-05-17', hours: 2.5, status: 'Saved' },
  { id: 'ts_2', userId: 'user_rahul', projectId: 'proj_data_mod', projectName: 'Data Modernization', clientName: 'ABC Corp', taskName: 'Data pipeline development', workDescription: 'Implemented incremental extraction batch jobs', date: '2024-05-14', hours: 2.5, status: 'Saved' },
  { id: 'ts_3', userId: 'user_rahul', projectId: 'proj_qlik', projectName: 'Qlik Implementation', clientName: 'Global Finance Ltd', taskName: 'Client calls & documentation', workDescription: 'Requirements clarification call with Global Finance team', date: '2024-05-16', hours: 1.0, status: 'Saved' },
  { id: 'ts_4', userId: 'user_rahul', projectId: 'proj_internal_tools', projectName: 'Internal Tools', clientName: 'Internal', taskName: 'HRMS module enhancement', workDescription: 'Refactored backend permission middleware', date: '2024-05-13', hours: 0.5, status: 'Saved' },
  { id: 'ts_5', userId: 'user_rahul', projectId: 'proj_qlik', projectName: 'Qlik Implementation', clientName: 'Global Finance Ltd', taskName: 'Qlik Replicate configuration', workDescription: 'Configured CDC jobs for SAP ECC to Snowflake', date: '2024-05-15', hours: 2.0, status: 'Saved' }
];

const relativeIsoTime = (minutesAgo: number): { createdAt: string; timestamp: string } => {
  const date = new Date(Date.now() - minutesAgo * 60 * 1000);
  return {
    createdAt: date.toISOString(),
    timestamp: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
};

export const initialActivities: ProjectActivity[] = [
  {
    id: 'act_1',
    projectId: 'proj_qlik',
    userId: 'user_rahul',
    userName: 'Rahul Mehta',
    userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    userRole: 'Data Engineer',
    actionType: 'Status Change',
    description: 'updated the status of QLK-1234 Configure CDC jobs for SAP to In Progress',
    targetRef: 'QLK-1234',
    ...relativeIsoTime(12)
  },
  {
    id: 'act_2',
    projectId: 'proj_qlik',
    userId: 'user_priya',
    userName: 'Priya Sharma',
    userAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    userRole: 'Qlik Developer',
    actionType: 'Comment',
    description: 'commented on QLK-1235 Data validation and testing: "Initial load completed in UAT. Data validation in progress."',
    targetRef: 'QLK-1235',
    ...relativeIsoTime(45)
  },
  {
    id: 'act_3',
    projectId: 'proj_qlik',
    userId: 'user_amit',
    userName: 'Amit Patel',
    userAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    userRole: 'BI Analyst',
    actionType: 'Document',
    description: 'uploaded a new document Architecture Diagram.docx',
    targetRef: 'Architecture Diagram.docx',
    ...relativeIsoTime(95)
  },
  {
    id: 'act_4',
    projectId: 'proj_qlik',
    userId: 'user_neha',
    userName: 'Neha Singh',
    userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    userRole: 'ETL Developer',
    actionType: 'Task Update',
    description: 'updated progress on QLK-1237 Performance tuning to 40%',
    targetRef: 'QLK-1237',
    ...relativeIsoTime(160)
  },
  {
    id: 'act_5',
    projectId: 'proj_qlik',
    userId: 'user_sarah',
    userName: 'Sarah Wilson',
    userAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    userRole: 'Project Manager',
    actionType: 'Milestone',
    description: 'marked milestone M2 Environment Setup as Completed',
    targetRef: 'M2',
    ...relativeIsoTime(1440)
  },
  {
    id: 'act_6',
    projectId: 'proj_data_mod',
    userId: 'user_rahul',
    userName: 'Rahul Mehta',
    userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    userRole: 'Data Engineer',
    actionType: 'Progress Update',
    description: 'updated MOD-103 Develop ETL pipelines in PySpark progress to 65%',
    targetRef: 'MOD-103',
    ...relativeIsoTime(28)
  },
  {
    id: 'act_7',
    projectId: 'proj_data_mod',
    userId: 'user_ananya',
    userName: 'Ananya Shah',
    userAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
    userRole: 'BI Developer',
    actionType: 'Task Update',
    description: 'started work on MOD-104 Build executive KPI dashboards',
    targetRef: 'MOD-104',
    ...relativeIsoTime(120)
  },
  {
    id: 'act_8',
    projectId: 'proj_data_mod',
    userId: 'user_priya',
    userName: 'Priya Sharma',
    userAvatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
    userRole: 'Project Manager',
    actionType: 'Milestone',
    description: 'marked milestone M1 Discovery & Design as Completed',
    targetRef: 'M1',
    ...relativeIsoTime(1500)
  },
  {
    id: 'act_9',
    projectId: 'proj_data_int',
    userId: 'user_rahul',
    userName: 'Rahul Mehta',
    userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    userRole: 'ETL Developer',
    actionType: 'Progress Update',
    description: 'updated INT-301 Inventory Talend jobs to 75%',
    targetRef: 'INT-301',
    ...relativeIsoTime(65)
  },
  {
    id: 'act_10',
    projectId: 'proj_data_int',
    userId: 'user_sarah',
    userName: 'Sarah Wilson',
    userAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    userRole: 'Project Manager',
    actionType: 'Milestone',
    description: 'flagged milestone M2 ETL Job Migration as At Risk',
    targetRef: 'M2',
    ...relativeIsoTime(1560)
  },
  {
    id: 'act_11',
    projectId: 'proj_internal_tools',
    userId: 'user_rahul',
    userName: 'Rahul Mehta',
    userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    userRole: 'Developer',
    actionType: 'Time Log',
    description: 'logged 0.5 hrs on HRMS module enhancement',
    targetRef: 'IT-01',
    ...relativeIsoTime(210)
  }
];

export const initialAttendance: AttendanceRecord[] = [
  // Arpita Patil (Admin)
  { id: 'att_a1', userId: 'user_arpita', date: '20 May 2024', day: 'Monday', punchIn: '08:45 AM', punchOut: '--:--', breakDuration: '30 mins', workingHours: '6h 15m', status: 'Present' },
  { id: 'att_a2', userId: 'user_arpita', date: '17 May 2024', day: 'Friday', punchIn: '08:50 AM', punchOut: '06:30 PM', breakDuration: '45 mins', workingHours: '8h 55m', status: 'Present' },
  { id: 'att_a3', userId: 'user_arpita', date: '16 May 2024', day: 'Thursday', punchIn: '09:00 AM', punchOut: '06:15 PM', breakDuration: '50 mins', workingHours: '8h 25m', status: 'Present' },

  // Priya Sharma (PM)
  { id: 'att_p1', userId: 'user_priya', date: '20 May 2024', day: 'Monday', punchIn: '09:05 AM', punchOut: '--:--', breakDuration: '40 mins', workingHours: '5h 55m', status: 'Present' },
  { id: 'att_p2', userId: 'user_priya', date: '17 May 2024', day: 'Friday', punchIn: '09:00 AM', punchOut: '06:00 PM', breakDuration: '1h 00m', workingHours: '8h 00m', status: 'Present' },

  // Rahul Mehta (Employee)
  { id: 'att_r1', userId: 'user_rahul', date: '20 May 2024', day: 'Monday', punchIn: '09:15 AM', punchOut: '--:--', breakDuration: '45 mins', workingHours: '5h 45m', status: 'Present' },
  { id: 'att_r2', userId: 'user_rahul', date: '17 May 2024', day: 'Friday', punchIn: '09:05 AM', punchOut: '06:15 PM', breakDuration: '1h 00m', workingHours: '8h 10m', status: 'Present' },
  { id: 'att_r3', userId: 'user_rahul', date: '16 May 2024', day: 'Thursday', punchIn: '09:42 AM', punchOut: '06:45 PM', breakDuration: '50 mins', workingHours: '8h 13m', status: 'Late' },
  { id: 'att_r4', userId: 'user_rahul', date: '15 May 2024', day: 'Wednesday', punchIn: '09:10 AM', punchOut: '06:10 PM', breakDuration: '1h 00m', workingHours: '8h 00m', status: 'Present' },
  { id: 'att_r5', userId: 'user_rahul', date: '14 May 2024', day: 'Tuesday', punchIn: '09:00 AM', punchOut: '01:30 PM', breakDuration: '30 mins', workingHours: '4h 00m', status: 'Half Day' }
];

export const initialLeaves: LeaveApplication[] = [
  // Arpita Patil (Admin)
  { id: 'lv_a1', userId: 'user_arpita', type: 'Privilege Leave (PL)', startDate: '03 Jun 2024', endDate: '04 Jun 2024', days: 2, reason: 'Executive strategic offsite', appliedOn: '15 May 2024', status: 'Approved' },

  // Priya Sharma (PM)
  { id: 'lv_p1', userId: 'user_priya', type: 'Casual Leave (CL)', startDate: '24 May 2024', endDate: '24 May 2024', days: 1, reason: 'Family engagement', appliedOn: '18 May 2024', status: 'Approved' },

  // Rahul Mehta (Employee)
  { id: 'lv_r1', userId: 'user_rahul', type: 'Privilege Leave (PL)', startDate: '10 May 2024', endDate: '10 May 2024', days: 1, reason: 'Family function', appliedOn: '05 May 2024', status: 'Approved' },
  { id: 'lv_r2', userId: 'user_rahul', type: 'Casual Leave (CL)', startDate: '28 May 2024', endDate: '29 May 2024', days: 2, reason: 'Personal errands and bank appointments', appliedOn: '18 May 2024', status: 'Pending' },
  { id: 'lv_r3', userId: 'user_rahul', type: 'Sick Leave (SL)', startDate: '12 Apr 2024', endDate: '12 Apr 2024', days: 1, reason: 'Viral fever recovery', appliedOn: '12 Apr 2024', status: 'Approved' }
];
