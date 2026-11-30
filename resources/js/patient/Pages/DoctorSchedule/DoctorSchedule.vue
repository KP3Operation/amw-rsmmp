<script setup>
import { useDoctorScheduleStore } from "@patient/+store/doctor-schedule.store.js";
import { useServiceUnitStore } from "@patient/+store/service-unit.store.js";
import { useLayoutStore } from "@shared/+store/layout.store.js";
import Header from "@shared/Components/Header/Header.vue";
import Pagination from "@shared/Components/Pagination/Pagination.vue";
import apiRequest from "@shared/utils/axios.js";
import { convertDateToFormField } from "@shared/utils/helpers.js";
import { usePagination } from "@shared/utils/usePagination.js";
import { storeToRefs } from "pinia";
import { onMounted, watch } from "vue";

const layoutStore = useLayoutStore();
const { isLoading } = storeToRefs(layoutStore);
const doctorScheduleStore = useDoctorScheduleStore();
const { schedules, selectedDate, selectedServiceUnitId } =
    storeToRefs(doctorScheduleStore);
const serviceUnitStore = useServiceUnitStore();
const { serviceUnits } = storeToRefs(serviceUnitStore);

// Satu hari bisa memuat puluhan dokter, jadi daftarnya dipecah per halaman.
// Nilai yang sama dipakai untuk memotong data dan untuk komponen Pagination;
// default komponennya 5, jadi harus diteruskan eksplisit lewat :per-page.
const SCHEDULES_PER_PAGE = 5;
const {
    page: schedulePage, 
    totalItems: scheduleTotal,
    paginatedItems: pagedSchedules,
} = usePagination(schedules, SCHEDULES_PER_PAGE);

const fetchDoctorSchedules = () => {
    layoutStore.updateLoadingState(true);
    apiRequest
        .get(`/api/v1/patient/doctor/schedules`, {
            params: {
                date: `${selectedDate.value}`,
                service_unit_id: `${selectedServiceUnitId.value}`,
            },
        })
        .then((response) => {
            const data = response.data;
            doctorScheduleStore.updateSchedules(data.schedules);
            serviceUnitStore.updateServiceUnits(data.service_units);
        })
        .catch((error) => {
            // error.response kosong saat tidak ada balasan sama sekali (jaringan
            // putus, timeout); tanpa optional chaining catch ini sendiri
            // melempar TypeError dan alert tidak pernah muncul.
            layoutStore.toggleErrorAlert(
                error.response?.data?.message ?? error.message
            );
        })
        .finally(() => {
            layoutStore.updateLoadingState(false);
        });
};

const selectParamedicId = (id) => {
    doctorScheduleStore.updateSelectedParamedicId(id);
};

watch(selectedDate, (newValue, oldValue) => {
    if (newValue !== "") {
        doctorScheduleStore.updateSelectedDate(newValue);
        fetchDoctorSchedules();
    } else {
        doctorScheduleStore.updateSelectedDate(
            convertDateToFormField(new Date())
        );
        fetchDoctorSchedules();
    }
});

watch(selectedServiceUnitId, (newValue, oldValue) => {
    doctorScheduleStore.updateSelectedServiceUnitId(newValue);
    fetchDoctorSchedules();
});

onMounted(() => {
    fetchDoctorSchedules();
});
</script>

<template>
    <Header :title="$t('doctor_schedule.title')" :with-back-url="true"></Header>
    <div class="px-4 pt-8 mt-4">
        <section class="d-flex col-gap-20 justify-content-between">
            <div>
                <label for="unit" class="fs-5 text-gray-700">{{ $t('doctor_schedule.unit') }}</label>
                <select
                    v-model="selectedServiceUnitId"
                    name="unit"
                    id="unit"
                    class="form-select mt-2"
                >
                    <option value="">{{ $t('doctor_schedule.all_unit') }}</option>
                    <option
                        v-for="unit in serviceUnits"
                        :value="unit.serviceUnitID"
                    >
                        {{ unit.serviceUnitName }}
                    </option>
                </select>
            </div>
            <div>
                <label for="tanggal" class="fs-5 text-gray-700">{{ $t('doctor_schedule.date') }}</label>
                <input
                    v-model="selectedDate"
                    type="date"
                    name="tanggal"
                    id="tanggal"
                    class="form-control mt-2"
                />
            </div>
        </section>
        <section class="d-flex flex-column rows-gap-16 mt-4" v-if="!isLoading">
            <div
                class="bg-blue-100 rounded px-4 py-3"
                v-for="(schedule, index) in pagedSchedules"
                :key="`${schedule.paramedicID}-${schedule.serviceUnitID}-${index}`"
            >
                <!--
                    text-break: gelar dokter ditulis rapat tanpa spasi
                    ("Dr.dr.Darmadi,M.Ked(PD),SpPD,...") sehingga browser
                    menganggapnya satu kata utuh dan menolak membungkusnya.
                    Tanpa ini teksnya meluber keluar dari kartu.
                -->
                <p class="fw-semibold text-break">{{ schedule.paramedicName }}</p>
                <p class="mt-2 fs-5 text-gray-700">
                    {{ schedule.serviceUnitName }}
                </p>
                <router-link
                    @click="selectParamedicId(schedule.paramedicID)"
                    :to="{
                        name: 'DoctorScheduleDetailPage',
                        query: { paramedicId: schedule.paramedicID },
                    }"
                    class="d-block btn btn-blue-500-rounded-sm mt-3"
                    >{{ $t('doctor_schedule.detail') }}</router-link
                >
            </div>
            <Pagination
                v-model="schedulePage"
                :total-items="scheduleTotal"
                :per-page="SCHEDULES_PER_PAGE"
                nav-label="Navigasi halaman jadwal dokter" />
        </section>
        <div class="text-center mt-3" v-if="isLoading">
            <div class="spinner-border" role="status">
                <span class="visually-hidden">Loading...</span>
            </div>
        </div>
    </div>
</template>
