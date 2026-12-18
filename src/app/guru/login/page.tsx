"use client";
import { GraduationCap } from "lucide-react";
import { SimpleRoleLogin } from "@/components/school/simple-role-login";
export default function Page() { return <SimpleRoleLogin roleLabel="Guru" roleIcon={GraduationCap} redirectTo="/guru/dashboard" storageKey="smp453.guru.session" session={{ id: "guru-sim-001", name: "Guru", photoUrl: null, subjects: [], classes: [], academicYear: "2026/2027", isSimulation: true }} helpHref="/login/lupa-password" />; }
