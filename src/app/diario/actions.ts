
'use server';

import { db } from '@/lib/firebase';
import {
  collection,
  query,
  where,
  getDocs,
  type Timestamp,
  orderBy,
  type QueryConstraint,
} from 'firebase/firestore';
import type { LoggedUser } from '../actions';
import { format, parse, startOfMonth, endOfMonth } from 'date-fns';

export interface DiaryEntry {
  id: string;
  text: string;
  employeeName: string;
  employeeId: string;
  authorName: string;
  authorId: string;
  createdAt: string;
  reviewId: string;
}

export async function getDiaryEntries(user: LoggedUser, filters: { period: string, employeeId?: string }): Promise<DiaryEntry[]> {
    if (user.role === 'Colaborador') return [];

    const { period, employeeId } = filters;
    
    const currentPeriodDate = parse(period, 'yyyy-MM', new Date());
    const startDate = startOfMonth(currentPeriodDate);
    const endDate = endOfMonth(currentPeriodDate);

    const queryConstraints: QueryConstraint[] = [
        where('createdAt', '>=', startDate),
        where('createdAt', '<=', endDate),
    ];
    
    if (employeeId) {
        queryConstraints.push(where('employeeId', '==', employeeId));
    }
    
    // Gerente não pode mais ser filtrado aqui para evitar erro de indice
    // if (user.role === 'Gerente') {
    //     queryConstraints.push(where('authorId', '==', user.id));
    // }

    const observationsQuery = query(
        collection(db, 'weekly_observations_diary'),
        ...queryConstraints
    );

    const snapshot = await getDocs(observationsQuery);

    let entries = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
            id: doc.id,
            text: data.text,
            employeeName: data.employeeName,
            employeeId: data.employeeId,
            authorName: data.authorName,
            authorId: data.authorId,
            createdAt: (data.createdAt as Timestamp).toDate().toISOString(),
            reviewId: data.reviewId,
        } as DiaryEntry
    });
    
    // Filtrar por gerente no código, se necessário
    if (user.role === 'Gerente') {
        entries = entries.filter(entry => entry.authorId === user.id);
    }


    // Sort in code to avoid composite index
    return entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
