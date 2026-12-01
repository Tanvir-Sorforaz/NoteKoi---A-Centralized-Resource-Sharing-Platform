export interface SemesterListItem {
  id: string;
  number: number;
  name: string;
}

export interface SemesterCategory {
  id: string | null;
  name: string;
  isSystem: boolean;
  fileCount: number;
}

export interface SemesterCourse {
  id: string;
  courseId: string;
  name: string;
  department: string;
  teacherNames: string[];
  fileCount: number;
  categories: SemesterCategory[];
}

export interface SemesterDetail {
  id: string;
  number: number;
  name: string;
  courses: SemesterCourse[];
}
