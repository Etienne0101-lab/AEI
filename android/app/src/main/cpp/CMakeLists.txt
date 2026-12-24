cmake_minimum_required(VERSION 3.22.1)
project(aei_native)
add_library(aei_native SHARED aei_native.cpp)
target_link_libraries(aei_native android log)
# Phase 3: add llama.cpp here as a subdirectory with
# GGML_CPU_KLEIDIAI=ON, GGML_NATIVE=OFF, GGML_OPENMP=OFF, GGML_LLAMAFILE=OFF
# and link llama/ggml into aei_native. Until then nativeStatus() says so.
